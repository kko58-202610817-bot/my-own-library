const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('search-input');
const shelf = document.getElementById('shelf');
const resultsSection = document.getElementById('results-section');
const resultsCount = document.getElementById('results-count');
const emptyState = document.getElementById('empty-state');
const recommendBtn = document.getElementById('recommend-btn');
const recommendStatus = document.getElementById('recommend-status');
const recommendList = document.getElementById('recommend-list');
const historyList = document.getElementById('history-list');
const bookTemplate = document.getElementById('book-card-template');

// simple deterministic hue from a string, used to color each book's spine band
function hueFromString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash) % 360;
}

function renderBooks(books) {
  shelf.innerHTML = '';
  books.forEach((book, i) => {
    const node = bookTemplate.content.cloneNode(true);
    const hue = hueFromString(book.categoryName || book.title || String(i));

    node.querySelector('.spine-band').style.background = `hsl(${hue} 45% 42%)`;
    node.querySelector('.spine-index').textContent = `NO.${String(i + 1).padStart(3, '0')}`;
    node.querySelector('.spine-cover').src = book.cover || '';
    node.querySelector('.spine-cover').alt = book.title || '';
    node.querySelector('.spine-title').textContent = book.title || '제목 없음';
    node.querySelector('.spine-author').textContent = book.author || '';
    node.querySelector('.spine-pub').textContent = [book.publisher, book.pubDate].filter(Boolean).join(' · ');
    node.querySelector('.spine-price').textContent = book.priceSales ? `${Number(book.priceSales).toLocaleString()}원` : '';
    const link = node.querySelector('.spine-link');
    link.href = book.link || '#';

    shelf.appendChild(node);
  });
}

function renderHistory(items) {
  historyList.innerHTML = '';
  items.slice(0, 15).forEach((q) => {
    const li = document.createElement('li');
    li.textContent = q;
    historyList.appendChild(li);
  });
}

async function loadHistory() {
  try {
    const res = await fetch('/.netlify/functions/history');
    if (!res.ok) return;
    const data = await res.json();
    renderHistory(data.queries || []);
  } catch (err) {
    console.error('이력 로드 실패', err);
  }
}

async function saveHistory(query) {
  try {
    await fetch('/.netlify/functions/history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query })
    });
  } catch (err) {
    console.error('이력 저장 실패', err);
  }
}

searchForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const query = searchInput.value.trim();
  if (!query) return;

  emptyState.hidden = true;
  resultsSection.hidden = false;
  resultsCount.textContent = '검색 중…';
  shelf.innerHTML = '';

  try {
    const res = await fetch(`/.netlify/functions/aladin-search?query=${encodeURIComponent(query)}`);
    if (!res.ok) throw new Error('검색 요청 실패');
    const data = await res.json();
    const books = data.books || [];

    resultsCount.textContent = `${books.length}건`;
    renderBooks(books);

    await saveHistory(query);
    loadHistory();
  } catch (err) {
    console.error(err);
    resultsCount.textContent = '검색 중 오류가 발생했어요';
  }
});

recommendBtn.addEventListener('click', async () => {
  recommendBtn.disabled = true;
  recommendStatus.textContent = '최근 검색 이력을 분석하고 있어요…';
  recommendList.innerHTML = '';

  try {
    const res = await fetch('/.netlify/functions/recommend', { method: 'POST' });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || '추천 요청 실패');
    }
    const data = await res.json();
    const recs = data.recommendations || [];

    if (recs.length === 0) {
      recommendStatus.textContent = '추천을 생성할 검색 이력이 부족해요. 먼저 몇 권 검색해보세요.';
    } else {
      recommendStatus.textContent = '';
      recs.forEach((rec) => {
        const item = document.createElement('div');
        item.className = 'rec-item';
        const h4 = document.createElement('h4');
        h4.textContent = rec.title;
        const p = document.createElement('p');
        p.textContent = rec.reason;
        item.appendChild(h4);
        item.appendChild(p);
        recommendList.appendChild(item);
      });
    }
  } catch (err) {
    console.error(err);
    recommendStatus.textContent = '추천을 불러오지 못했어요. 잠시 후 다시 시도해주세요.';
  } finally {
    recommendBtn.disabled = false;
  }
});

loadHistory();
