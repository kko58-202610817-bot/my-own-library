// GET  /.netlify/functions/history        -> 최근 검색어 목록 반환
// POST /.netlify/functions/history {query} -> 검색어 1건 저장
//
// MVP 단계라 로그인/사용자 구분이 없고, 전체 검색 이력을 하나의 컬렉션에 저장합니다.
// 사용자별로 나누려면 프론트에서 임의의 device id를 만들어 body에 함께 보내고,
// 아래 쿼리에 { userId } 필터를 추가하면 됩니다.

const { getDb } = require('./db');

exports.handler = async (event) => {
  try {
    const db = await getDb();
    const collection = db.collection('search_history');

    if (event.httpMethod === 'POST') {
      const body = JSON.parse(event.body || '{}');
      const query = (body.query || '').trim();

      if (!query) {
        return { statusCode: 400, body: JSON.stringify({ error: 'query가 필요합니다.' }) };
      }

      await collection.insertOne({ query, createdAt: new Date() });
      return { statusCode: 200, body: JSON.stringify({ ok: true }) };
    }

    // GET: 최근 순 검색어, 중복 제거해서 최대 30개
    const docs = await collection
      .find({}, { projection: { query: 1, _id: 0 } })
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();

    const seen = new Set();
    const queries = [];
    for (const doc of docs) {
      if (!seen.has(doc.query)) {
        seen.add(doc.query);
        queries.push(doc.query);
      }
      if (queries.length >= 30) break;
    }

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ queries })
    };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: '이력 처리 중 오류가 발생했습니다.', detail: err.message }) };
  }
};
