// POST /.netlify/functions/recommend
// MongoDB에 쌓인 최근 검색어를 모아 OpenAI Chat Completions API에 전달하고,
// 구조화된 추천 목록(JSON)을 받아 그대로 프론트에 전달합니다.

const { getDb } = require('./db');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'POST만 지원합니다.' }) };
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return { statusCode: 500, body: JSON.stringify({ error: 'OPENAI_API_KEY 환경변수가 설정되지 않았습니다.' }) };
  }

  try {
    const db = await getDb();
    const docs = await db
      .collection('search_history')
      .find({}, { projection: { query: 1, _id: 0 } })
      .sort({ createdAt: -1 })
      .limit(20)
      .toArray();

    const seen = new Set();
    const recentQueries = [];
    for (const doc of docs) {
      if (!seen.has(doc.query)) {
        seen.add(doc.query);
        recentQueries.push(doc.query);
      }
      if (recentQueries.length >= 10) break;
    }

    if (recentQueries.length === 0) {
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recommendations: [] })
      };
    }

    const systemPrompt = `당신은 한국어 사용자를 위한 도서 추천 사서입니다.
사용자의 최근 검색어 목록을 보고, 취향(장르, 주제, 작가 성향 등)을 추론해
아직 언급되지 않은 책 5권을 추천하세요.
반드시 아래 JSON 형식으로만 응답하고, 다른 텍스트는 절대 포함하지 마세요.

{"recommendations":[{"title":"책 제목 - 저자","reason":"이 책을 추천하는 한 문장 이유"}]}`;

    const userPrompt = `최근 검색어 목록: ${recentQueries.join(', ')}`;

    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.7,
        response_format: { type: 'json_object' }
      })
    });

    if (!res.ok) {
      const errText = await res.text();
      return { statusCode: 502, body: JSON.stringify({ error: 'OpenAI API 호출 실패', detail: errText.slice(0, 300) }) };
    }

    const data = await res.json();
    const raw = data.choices?.[0]?.message?.content || '{}';

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { statusCode: 502, body: JSON.stringify({ error: 'OpenAI 응답을 JSON으로 해석하지 못했습니다.' }) };
    }

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recommendations: parsed.recommendations || [] })
    };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: '추천 처리 중 오류가 발생했습니다.', detail: err.message }) };
  }
};
