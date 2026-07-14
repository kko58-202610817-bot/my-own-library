// 서버리스 환경에서는 함수가 호출될 때마다 새로 커넥션을 맺으면 느려지고
// MongoDB Atlas 커넥션 한도를 빠르게 소진할 수 있어, 모듈 스코프에 캐싱합니다.
// (같은 함수 컨테이너가 재사용(warm start)될 때 연결을 재활용)

const { MongoClient } = require('mongodb');

let cachedClient = null;

async function getDb() {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB || 'book_search_app';

  if (!uri) {
    throw new Error('MONGODB_URI 환경변수가 설정되지 않았습니다.');
  }

  if (cachedClient && cachedClient.topology && cachedClient.topology.isConnected()) {
    return cachedClient.db(dbName);
  }

  const client = new MongoClient(uri);
  await client.connect();
  cachedClient = client;
  return client.db(dbName);
}

module.exports = { getDb };
