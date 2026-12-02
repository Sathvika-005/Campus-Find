import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X, ChevronLeft, ChevronRight, MapPin, Sparkles } from 'lucide-react';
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
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [aiOpen, setAiOpen] = useState(false);
  const [aiType, setAiType] = useState('LOST');
  const [aiQuery, setAiQuery] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMatches, setAiMatches] = useState([]);
  const [aiMeta, setAiMeta] = useState(null);
  const [aiError, setAiError] = useState('');

  const load = (query = filters, requestedPage = page) => {
    setLoading(true);
    setError('');
    api
      .get('/items', { params: { ...query, page: requestedPage, limit: 9 } })
      .then((response) => {
        setItems(response.data.items);
        setPages(response.data.pagination.pages || 1);
        setTotal(response.data.pagination.total || 0);
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [page]);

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

  const runAiMatch = async (event) => {
    event.preventDefault();
    if (aiQuery.trim().length < 4) {
      setAiError('Describe the item in a few words so the AI can search.');
      return;
    }
    setAiBusy(true);
    setAiError('');
    setAiMatches([]);
    setAiMeta(null);
    try {
      const response = await api.post('/ai/match', { description: aiQuery, type: aiType });
      setAiMatches(response.data.matches || []);
      setAiMeta(response.data);
    } catch (err) {
      setAiError(errorMessage(err));
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="container page-wrap">
      <div className="page-heading browse-heading">
        <div className="browse-heading-copy">
          <div className="eyebrow">CMRIT CAMPUS COMMUNITY BOARD</div>
          <h1>Lost an item? Find it.</h1>
          <p>Search below, or let our AI connect the dots between lost and found listings.</p>
          <button type="button" className="ai-hero-button" onClick={() => setAiOpen((open) => !open)}>
            <Sparkles size={15} /> {aiOpen ? 'Hide AI Smart Match' : 'Try AI Smart Match'}
          </button>
        </div>
      </div>

      {aiOpen && (
        <section className="ai-search" aria-label="AI Smart Match">
          <div className="ai-search-head">
            <div>
              <div className="eyebrow">
                <Sparkles size={13} /> CAMPUSFIND AI
              </div>
              <h2>Describe it like you'd tell a friend.</h2>
              <p>Our matching engine reads every open listing in MongoDB, compares colours, keywords, category, place and date, then ranks the best possibilities.</p>
            </div>
            <button type="button" className="ai-close" onClick={() => setAiOpen(false)} aria-label="Close AI Smart Match">
              <X size={18} />
            </button>
          </div>

          <form className="ai-search-form" onSubmit={runAiMatch}>
            <div className="segmented ai-type-toggle">
              <button type="button" className={aiType === 'LOST' ? 'selected' : ''} onClick={() => setAiType('LOST')}>
                I lost something
              </button>
              <button type="button" className={aiType === 'FOUND' ? 'selected' : ''} onClick={() => setAiType('FOUND')}>
                I found something
              </button>
            </div>
            <textarea
              rows="2"
              maxLength="1000"
              value={aiQuery}
              onChange={(event) => setAiQuery(event.target.value)}
              placeholder="e.g. Blue steel water bottle with a black lid, lost near the library after lunch"
            />
            <div className="ai-search-actions">
              <small>{aiMeta?.ai ? `${aiMeta.ai.engine} · scanned ${aiMeta.scanned} listings` : 'No data leaves the campus server.'}</small>
              <button className="button button-dark" disabled={aiBusy}>
                <Sparkles size={15} /> {aiBusy ? 'Matching…' : 'Find AI matches'}
              </button>
            </div>
          </form>

          {aiError && <div className="alert">{aiError}</div>}
          {aiBusy && (
            <div className="ai-loading" role="status">
              <span className="ai-pulse" /> Reading listings and scoring similarities…
            </div>
          )}

          {!aiBusy && aiMatches.length > 0 && (
            <div className="ai-results">
              <div className="ai-results-head">
                <strong>{aiMatches.length} possible match{aiMatches.length > 1 ? 'es' : ''}</strong>
                <span>{aiMeta?.inferredCategory && aiMeta.inferredCategory !== 'Others' ? `Detected category: ${aiMeta.inferredCategory}` : 'Ranked by AI confidence'}</span>
              </div>
              <div className="ai-results-grid">
                {aiMatches.map((match) => (
                  <div className="ai-result" key={match.item._id}>
                    <div className="ai-result-score">
                      <span>
                        <strong>{match.score}%</strong>
                        <small>{match.confidence} match</small>
                      </span>
                      <div className="ai-score-bar" aria-hidden="true">
                        <i style={{ width: `${match.score}%` }} />
                      </div>
                    </div>
                    <ItemCard item={match.item} />
                    {match.reasons?.length > 0 && (
                      <ul className="ai-reasons">
                        {match.reasons.slice(0, 3).map((reason) => (
                          <li key={reason}>{reason}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {!aiBusy && aiMeta && aiMatches.length === 0 && (
            <div className="ai-empty">
              <Sparkles size={22} />
              <strong>No strong match yet.</strong>
              <p>Try adding a colour, brand, or place. You can also post it so the community can help.</p>
            </div>
          )}
        </section>
      )}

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
              <option value="">Lost & found</option>
              <option>LOST</option>
              <option>FOUND</option>
            </select>
          </label>
          <label>
            <select value={filters.category} onChange={(event) => setFilter('category', event.target.value)}>
              <option value="">Every category</option>
              {categories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </label>
          <label>
            <MapPin size={15} />
            <input placeholder="Location" value={filters.location} onChange={(event) => setFilter('location', event.target.value)} />
          </label>
          <details className="date-filter">
            <summary>Dates</summary>
            <div className="date-pop">
              <label>
                From
                <input type="date" value={filters.from} onChange={(event) => setFilter('from', event.target.value)} />
              </label>
              <label>
                To
                <input type="date" value={filters.to} onChange={(event) => setFilter('to', event.target.value)} />
              </label>
            </div>
          </details>
          {Object.values(filters).some(Boolean) && (
            <button type="button" className="clear-filter" onClick={clearFilters}>
              Clear filters <X size={13} />
            </button>
          )}
        </div>
      </form>

      <div className="results-heading">
        <h2>Recent campus listings</h2>
        <span>{loading ? 'Loading…' : `${total} items`}</span>
      </div>
      {error && <div className="alert">{error}</div>}
      {loading ? (
        <div className="loading-grid">
          {[1, 2, 3].map((number) => (
            <div className="skeleton" key={number} />
          ))}
        </div>
      ) : items.length ? (
        <div className="item-grid">
          {items.map((item) => (
            <ItemCard item={item} key={item._id} />
          ))}
        </div>
      ) : (
        <div className="empty-card">
          <Search size={28} />
          <h3>No items found just yet.</h3>
          <p>Try a different search, or post an item to ask the community.</p>
        </div>
      )}
      {pages > 1 && (
        <div className="pagination">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
            <ChevronLeft size={16} /> Previous
          </button>
          <span>
            Page {page} of {pages}
          </span>
          <button disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Next <ChevronRight size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
