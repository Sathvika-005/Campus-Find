import { useEffect, useState } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import { api, asset, errorMessage } from '../api';
import { ArrowLeft, ArrowRight, CalendarDays, MapPin, ShieldCheck, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import ItemCard from '../components/ItemCard';

export default function ItemDetail() {
  const { id } = useParams();
  const location = useLocation();
  const [item, setItem] = useState(null);
  const [matches, setMatches] = useState([]);
  const [aiInfo, setAiInfo] = useState(null);
  const [imageIndex, setImageIndex] = useState(0);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api.get(`/items/${id}`),
      api.get(`/items/${id}/ai-matches`).catch(() => ({ data: { matches: [], ai: null } })),
    ])
      .then(([itemResponse, aiResponse]) => {
        setItem(itemResponse.data.item);
        setMatches(aiResponse.data.matches || []);
        setAiInfo(aiResponse.data.ai || null);
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setBusy(false));
  }, [id]);

  if (busy) return <div className="loader">Loading item…</div>;
  if (!item)
    return (
      <div className="container page-wrap">
        <div className="alert">{error || 'Item not found'}</div>
      </div>
    );

  return (
    <div className="container detail-page">
      <Link to="/browse" className="back-link">
        <ArrowLeft size={15} /> Back to browse
      </Link>
      {location.state?.notice && (
        <div className="notice">
          <ShieldCheck size={18} />
          {location.state.notice}
        </div>
      )}

      <div className="detail-grid">
        <div>
          <div className="gallery-main">
            {item.images?.length ? (
              <img src={asset(item.images[imageIndex])} alt={item.title} />
            ) : (
              <div className="gallery-empty">{item.category === 'Electronics' ? '⌁' : '◇'}</div>
            )}
            <span className={`pill ${item.type === 'LOST' ? 'pill-coral' : 'pill-green'}`}>
              {item.type === 'LOST' ? 'Lost' : 'Found'}
            </span>
            {item.images?.length > 1 && (
              <div className="gallery-controls">
                <button onClick={() => setImageIndex((imageIndex + item.images.length - 1) % item.images.length)} aria-label="Previous photo">
                  <ChevronLeft />
                </button>
                <span>
                  {imageIndex + 1} / {item.images.length}
                </span>
                <button onClick={() => setImageIndex((imageIndex + 1) % item.images.length)} aria-label="Next photo">
                  <ChevronRight />
                </button>
              </div>
            )}
          </div>
          {item.images?.length > 1 && (
            <div className="thumbs">
              {item.images.map((src, index) => (
                <button className={index === imageIndex ? 'active' : ''} onClick={() => setImageIndex(index)} key={src}>
                  <img src={asset(src)} alt={`${item.title} photo ${index + 1}`} loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="detail-copy">
          <div className="eyebrow">
            {item.category} <span>·</span> POSTED {new Date(item.createdAt).toLocaleDateString()}
          </div>
          <h1>{item.title}</h1>
          <p className="detail-description">{item.description}</p>

          <div className="detail-facts">
            <div>
              <MapPin />
              <span>
                <small>LAST SEEN</small>
                {item.location}
              </span>
            </div>
            <div>
              <CalendarDays />
              <span>
                <small>{item.type === 'LOST' ? 'LOST ON' : 'FOUND ON'}</small>
                {new Date(item.date).toLocaleDateString()}
              </span>
            </div>
          </div>

          {item.highValue && (
            <div className="secure-box">
              <ShieldCheck />
              <div>
                <strong>Extra-care handover</strong>
                <p>
                  This is marked high value. Deposit at {item.dropoffLocation || 'the campus security desk'}; an admin will
                  verify college ID before the final handover.
                </p>
              </div>
            </div>
          )}

          <div className="owner-row">
            <div className="owner-avatar">{item.owner?.name?.[0] || 'C'}</div>
            <span>
              Posted by <strong>{item.owner?.name || 'Campus member'}</strong>
              <small>Verified campus community</small>
            </span>
          </div>

          {item.status === 'OPEN' ? (
            <Link to={`/items/${id}/claim`} className="button button-dark button-full">
              {item.type === 'FOUND' ? 'Claim this item' : 'I found this item'} <ArrowRight size={17} />
            </Link>
          ) : (
            <div className="status-notice">This item is {item.status.toLowerCase().replace('_', ' ')}.</div>
          )}
          <p className="privacy-hint">
            <ShieldCheck size={14} /> Claims are reviewed by the finder. Verification details stay private.
          </p>
        </div>
      </div>

      {matches.length > 0 && (
        <section className="section matches-section">
          <div className="section-head">
            <div>
              <div className="eyebrow">
                <Sparkles size={13} /> AI MATCH REPORT
              </div>
              <h2>These look like a possible match.</h2>
            </div>
            <span className="ai-chip">{aiInfo?.engine || 'CampusFind AI'}</span>
          </div>
          <div className="ai-results-grid">
            {matches.map((match) => (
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
        </section>
      )}
    </div>
  );
}
