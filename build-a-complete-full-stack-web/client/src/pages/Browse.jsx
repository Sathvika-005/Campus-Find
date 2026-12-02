import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import { api, errorMessage } from '../api';
import ItemCard from '../components/ItemCard';

const categories = ['Electronics', 'ID/Cards', 'Books', 'Accessories', 'Bags', 'Keys', 'Others'];
const emptyFilters = { search: '', category: '', type: '', location: '', from: '', to: '' };

export default function Browse() {
  const [searchParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [filters, setFilters] = useState(() => ({ ...emptyFilters, type: searchParams.get('type') === 'FOUND' ? 'FOUND' : '' }));
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = (query = filters, requestedPage = page) => {
    setLoading(true);
    setError('');
    api.get('/items', { params: { ...query, page: requestedPage, limit: 9 } })
      .then((response) => {
        setItems(response.data.items);
        setPages(response.data.pagination.pages || 1);
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [page]);

  const setFilter = (key, value) => setFilters((current) => ({ ...current, [key]: value }));
  const submit = (event) => {
    event.preventDefault();
    if (page === 1) load(filters, 1);
    else setPage(1);
  };
  const clearFilters = () => {
    setFilters({ ...emptyFilters });
    if (page === 1) load(emptyFilters, 1);
    else setPage(1);
  };

  return <div className="container page-wrap">
    <div className="page-heading browse-heading">
      <div className="browse-heading-copy">
        <div className="eyebrow">CMRIT CAMPUS COMMUNITY BOARD</div>
        <h1>Lost an item? Find it.</h1>
        <p>Search below, then scroll to see the latest lost and found listings.</p>
      </div>
      <img className="browse-heading-art" src="/campusfind-box-illustration.png" alt="CampusFind box full of items waiting to be reunited with their owners" />
    </div>

    <form className="filter-bar" onSubmit={submit}>
      <label className="search-box">
        <Search size={19} />
        <input placeholder="Try ‘blue bottle’ or ‘library’" value={filters.search} onChange={(event) => setFilter('search', event.target.value)} />
        <button className="button button-dark button-small">Search</button>
      </label>
      <div className="filter-row">
        <label>
          <SlidersHorizontal size={15} />
          <select value={filters.type} onChange={(event) => setFilter('type', event.target.value)}>
            <option value="">Lost & found</option><option>LOST</option><option>FOUND</option>
          </select>
        </label>
        <label>
          <select value={filters.category} onChange={(event) => setFilter('category', event.target.value)}>
            <option value="">Every category</option>
            {categories.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <label><MapPin size={15} /><input placeholder="Location" value={filters.location} onChange={(event) => setFilter('location', event.target.value)} /></label>
        <details className="date-filter">
          <summary>Dates</summary>
          <div className="date-pop">
            <label>From<input type="date" value={filters.from} onChange={(event) => setFilter('from', event.target.value)} /></label>
            <label>To<input type="date" value={filters.to} onChange={(event) => setFilter('to', event.target.value)} /></label>
          </div>
        </details>
        {Object.values(filters).some(Boolean) && <button type="button" className="clear-filter" onClick={clearFilters}>Clear filters <X size={13} /></button>}
      </div>
    </form>

    <div className="results-heading"><h2>Recent campus listings</h2><span>{loading ? 'Loading…' : `${items.length} items`}</span></div>
    {error && <div className="alert">{error}</div>}
    {loading ? <div className="loading-grid">{[1, 2, 3].map((number) => <div className="skeleton" key={number} />)}</div>
      : items.length ? <div className="item-grid">{items.map((item) => <ItemCard item={item} key={item._id} />)}</div>
        : <div className="empty-card"><Search size={28} /><h3>No items found just yet.</h3><p>Try a different search, or post an item to ask the community.</p></div>}
    {pages > 1 && <div className="pagination"><button disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={16} /> Previous</button><span>Page {page} of {pages}</span><button disabled={page >= pages} onClick={() => setPage(page + 1)}>Next <ChevronRight size={16} /></button></div>}
  </div>;
}
