(function () {
  'use strict';

  var books = [];
  var reservations = [];
  var fuse = null;
  var currentFilter = 'all';

  var REPO_URL = '';

  function detectRepoUrl() {
    var scripts = document.querySelectorAll('script[data-repo]');
    if (scripts.length > 0) {
      return scripts[0].getAttribute('data-repo');
    }
    var loc = window.location;
    if (loc.hostname.endsWith('.github.io')) {
      var owner = loc.hostname.replace('.github.io', '');
      var repo = loc.pathname.split('/')[1] || '';
      return 'https://github.com/' + owner + '/' + repo;
    }
    return '';
  }

  function getDiscussionUrl(category) {
    if (!REPO_URL) return '#';
    return REPO_URL + '/discussions/new?category=' + encodeURIComponent(category);
  }

  function getReservationQueue(bookId) {
    var entry = reservations.find(function (r) { return r.bookId === bookId; });
    return entry ? entry.queue : [];
  }

  function formatDate(iso) {
    if (!iso) return '-';
    return iso.split('T')[0];
  }

  function daysSince(iso) {
    if (!iso) return 0;
    var diff = Date.now() - new Date(iso).getTime();
    return Math.floor(diff / (24 * 60 * 60 * 1000));
  }

  function renderStats() {
    var total = books.length;
    var available = books.filter(function (b) { return b.status === 'available'; }).length;
    var rented = books.filter(function (b) { return b.status === 'rented'; }).length;
    var reserved = reservations.reduce(function (sum, r) { return sum + r.queue.length; }, 0);

    document.getElementById('stat-total').textContent = total;
    document.getElementById('stat-available').textContent = available;
    document.getElementById('stat-rented').textContent = rented;
    document.getElementById('stat-reserved').textContent = reserved;
  }

  function createBookCard(book) {
    var queue = getReservationQueue(book.id);
    var days = daysSince(book.rentedAt);
    var isOverdue = book.status === 'rented' && days >= 14;

    var statusLabel = { available: '대여 가능', rented: '대여 중', reserved: '예약 중' };
    var badgeClass = 'badge badge-' + book.status;
    var label = statusLabel[book.status] || book.status;
    if (isOverdue) label = '반납 지연 (' + days + '일)';

    var card = document.createElement('div');
    card.className = 'book-card';

    var holderHtml = '';
    if (book.currentHolder) {
      holderHtml = '<span class="book-holder">@' + book.currentHolder + '</span>';
    }

    var categoryHtml = '';
    if (book.category) {
      categoryHtml = '<span class="book-category">' + book.category + '</span>';
    }

    var datesHtml = '';
    if (book.rentedAt) {
      var dueDate = new Date(new Date(book.rentedAt).getTime() + 14 * 24 * 60 * 60 * 1000);
      datesHtml = '<div class="book-dates">' +
        '대여일: ' + formatDate(book.rentedAt) +
        ' &middot; 반납기한: ' + dueDate.toISOString().split('T')[0] +
        '</div>';
    }

    var reservationHtml = '';
    if (queue.length > 0) {
      reservationHtml = '<div class="reservation-info">' +
        '<strong>예약 대기:</strong> ' +
        queue.map(function (q, i) { return (i + 1) + '순위 @' + q.user; }).join(', ') +
        ' (' + queue.length + '/3)' +
        '</div>';
    }

    card.innerHTML =
      '<div class="book-card-header">' +
        '<div class="book-title">' + escapeHtml(book.title) + '</div>' +
        '<span class="book-id">' + book.id + '</span>' +
      '</div>' +
      '<div class="book-author">' + escapeHtml(book.author || '') + '</div>' +
      '<div class="book-meta">' +
        '<span class="' + badgeClass + '">' + label + '</span>' +
        holderHtml +
        categoryHtml +
      '</div>' +
      datesHtml +
      reservationHtml;

    return card;
  }

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  }

  function render(list) {
    var grid = document.getElementById('book-grid');
    grid.innerHTML = '';

    if (list.length === 0) {
      grid.innerHTML =
        '<div class="empty-state">' +
          '<h3>도서가 없습니다</h3>' +
          '<p>검색 조건에 맞는 도서가 없거나, 아직 등록된 도서가 없습니다.</p>' +
        '</div>';
      return;
    }

    list.forEach(function (book) {
      grid.appendChild(createBookCard(book));
    });
  }

  function getFilteredBooks() {
    if (currentFilter === 'all') return books;
    if (currentFilter === 'overdue') {
      return books.filter(function (b) {
        return b.status === 'rented' && daysSince(b.rentedAt) >= 14;
      });
    }
    return books.filter(function (b) { return b.status === currentFilter; });
  }

  function doSearch(query) {
    var filtered = getFilteredBooks();
    if (!query || !fuse) {
      render(filtered);
      return;
    }
    var results = fuse.search(query);
    var ids = results.map(function (r) { return r.item.id; });
    var matched = filtered.filter(function (b) { return ids.indexOf(b.id) !== -1; });
    render(matched);
  }

  function initSearch() {
    var input = document.getElementById('search-input');
    input.addEventListener('input', function () {
      doSearch(input.value.trim());
    });
  }

  function initFilters() {
    var buttons = document.querySelectorAll('.filter-btn');
    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        buttons.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        currentFilter = btn.getAttribute('data-filter');
        var input = document.getElementById('search-input');
        doSearch(input.value.trim());
      });
    });
  }

  function initNavLinks() {
    document.getElementById('link-rental').href = getDiscussionUrl('rental');
    document.getElementById('link-purchase').href = getDiscussionUrl('purchase-request');
  }

  function loadJSON(url) {
    return fetch(url).then(function (res) {
      if (!res.ok) return [];
      return res.json();
    }).catch(function () {
      return [];
    });
  }

  function init() {
    REPO_URL = detectRepoUrl();

    Promise.all([
      loadJSON('books.json'),
      loadJSON('reservations.json')
    ]).then(function (results) {
      books = results[0];
      reservations = results[1];

      fuse = new Fuse(books, {
        keys: [
          { name: 'title', weight: 0.7 },
          { name: 'author', weight: 0.5 },
          { name: 'isbn', weight: 0.3 },
          { name: 'category', weight: 0.2 },
          { name: 'id', weight: 0.1 }
        ],
        threshold: 0.3,
        ignoreLocation: true
      });

      renderStats();
      render(books);
      initSearch();
      initFilters();
      initNavLinks();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
