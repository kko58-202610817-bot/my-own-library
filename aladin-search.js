// GET /.netlify/functions/aladin-search?query=검색어
// 알라딘 Open API(ItemSearch)를 서버 사이드에서 호출해 키를 숨기고,
// 프론트에서 쓰기 편한 형태로 응답을 가공합니다.

exports.handler = async (event) => {
  const query = (event.queryStringParameters && event.queryStringParameters.query || '').trim();

  if (!query) {
    return { statusCode: 400, body: JSON.stringify({ error: 'query 파라미터가 필요합니다.' }) };
  }

  const ttbKey = process.env.ALADIN_API_KEY;
  if (!ttbKey) {
    return { statusCode: 500, body: JSON.stringify({ error: 'ALADIN_API_KEY 환경변수가 설정되지 않았습니다.' }) };
  }

  const params = new URLSearchParams({
    ttbkey: ttbKey,
    Query: query,
    QueryType: 'Keyword',
    MaxResults: '24',
    start: '1',
    SearchTarget: 'Book',
    output: 'js',
    Version: '20131101',
    Cover: 'Big'
  });

  const url = `https://www.aladin.co.kr/ttb/api/ItemSearch.aspx?${params.toString()}`;

  try {
    const res = await fetch(url);
    const text = await res.text();

    let data;
    try {
      data = JSON.parse(text);
    } catch {
      // 알라딘이 에러 시 JSON이 아닌 텍스트를 반환하는 경우가 있어 방어 처리
      return { statusCode: 502, body: JSON.stringify({ error: '알라딘 API 응답을 해석할 수 없습니다.', raw: text.slice(0, 300) }) };
    }

    const items = data.item || [];
    const books = items.map((item) => ({
      title: item.title,
      author: item.author,
      publisher: item.publisher,
      pubDate: item.pubDate,
      cover: item.cover,
      priceSales: item.priceSales,
      link: item.link,
      isbn13: item.isbn13,
      categoryName: item.categoryName,
      description: item.description
    }));

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ books })
    };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: '알라딘 API 호출에 실패했습니다.', detail: err.message }) };
  }
};
