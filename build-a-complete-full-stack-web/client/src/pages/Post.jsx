import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, errorMessage } from '../api';
import { ArrowLeft, ArrowRight, ImagePlus, ShieldCheck, Sparkles, X } from 'lucide-react';

const categories = ['Electronics', 'ID/Cards', 'Books', 'Accessories', 'Bags', 'Keys', 'Others'];

export default function Post() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({
    type: params.get('type') === 'FOUND' ? 'FOUND' : 'LOST',
    title: '',
    category: 'Electronics',
    description: '',
    location: '',
    date: new Date().toISOString().slice(0, 10),
    highValue: false,
    verificationQuestion: '',
    verificationAnswer: '',
  });
  const [files, setFiles] = useState([]);
  const [aiNotes, setAiNotes] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNotice, setAiNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const generateDraft = async () => {
    if (!aiNotes.trim()) {
      setError('Write a few words about the item first, then let AI draft it.');
      return;
    }
    setAiBusy(true);
    setError('');
    setAiNotice('');
    try {
      const response = await api.post('/ai/draft', {
        notes: aiNotes,
        type: form.type,
        category: form.category,
      });
      const draft = response.data.draft || {};
      setForm((current) => ({
        ...current,
        title: draft.title || current.title,
        description: draft.description || current.description,
        category: draft.category || current.category,
        verificationQuestion: draft.verificationQuestion || current.verificationQuestion,
      }));
      setAiNotice(
        `${response.data.ai?.provider === 'llm' ? 'AI' : 'Built-in AI'} draft ready. Review the details before posting.`
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setAiBusy(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (files.some((file) => !file.type.startsWith('image/'))) {
      setError('Please choose image files only.');
      return;
    }

    const body = new FormData();
    Object.entries(form).forEach(([key, value]) => body.append(key, value));
    files.forEach((file) => body.append('images', file));

    setBusy(true);
    try {
      const response = await api.post('/items', body);
      const topMatch = response.data.matches?.[0];
      const notice = response.data.dropoffLocation
        ? `Please deposit this high-value item at ${response.data.dropoffLocation}.`
        : topMatch
          ? `AI found a ${topMatch.score}% possible match: “${topMatch.item.title}”.`
          : '';
      nav(`/items/${response.data.item._id}`, { state: { notice } });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container form-page">
      <button className="back-link" onClick={() => nav(-1)}>
        <ArrowLeft size={15} /> Back
      </button>
      <div className="form-heading">
        <div className="eyebrow">ADD TO THE COMMUNITY BOARD</div>
        <h1>Tell us what happened.</h1>
        <p>Small details can make a big difference in getting an item home.</p>
      </div>

      <form className="form-card" onSubmit={submit}>
        <div className="segmented">
          <button type="button" className={form.type === 'LOST' ? 'selected' : ''} onClick={() => set('type', 'LOST')}>
            I lost something
          </button>
          <button type="button" className={form.type === 'FOUND' ? 'selected' : ''} onClick={() => set('type', 'FOUND')}>
            I found something
          </button>
        </div>

        <div className="ai-draft-box">
          <div className="ai-draft-head">
            <span className="ai-chip">
              <Sparkles size={13} /> CampusFind AI
            </span>
            <strong>Let AI write the first draft</strong>
            <p>Type one rough sentence. We will turn it into a clean listing, category and verification question.</p>
          </div>
          <textarea
            rows="2"
            maxLength="1200"
            value={aiNotes}
            onChange={(event) => setAiNotes(event.target.value)}
            placeholder="e.g. Found a blue steel water bottle near the library steps this morning"
          />
          <div className="ai-draft-actions">
            <small>{aiNotes.length}/1200 · You stay in control and can edit every field.</small>
            <button type="button" className="button button-light button-small" onClick={generateDraft} disabled={aiBusy}>
              <Sparkles size={14} /> {aiBusy ? 'Thinking…' : 'Generate with AI'}
            </button>
          </div>
          {aiNotice && (
            <div className="ai-notice" role="status">
              <Sparkles size={14} /> {aiNotice}
            </div>
          )}
        </div>

        <div className="field-grid">
          <label>
            Item name *
            <input required maxLength="100" placeholder="e.g. Silver laptop charger" value={form.title} onChange={(event) => set('title', event.target.value)} />
          </label>
          <label>
            Category *
            <select value={form.category} onChange={(event) => set('category', event.target.value)}>
              {categories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </label>
          <label className="span-2">
            Description *
            <textarea required maxLength="1500" rows="3" placeholder="Color, brand, identifying details..." value={form.description} onChange={(event) => set('description', event.target.value)} />
          </label>
          <label>
            Where? *
            <input required maxLength="160" placeholder="e.g. Engineering block, 2nd floor" value={form.location} onChange={(event) => set('location', event.target.value)} />
          </label>
          <label>
            When? *
            <input required type="date" value={form.date} onChange={(event) => set('date', event.target.value)} />
          </label>
        </div>

        {form.type === 'FOUND' && (
          <div className="private-box">
            <div className="private-icon">
              <ShieldCheck />
            </div>
            <div className="private-copy">
              <strong>A little secret, just for you.</strong>
              <p>Only people claiming this item will see the question. Keep the answer private; we'll never show it on the public listing.</p>
            </div>
            <label>
              Private verification question *
              <input required maxLength="300" placeholder="What sticker is on the lid?" value={form.verificationQuestion} onChange={(event) => set('verificationQuestion', event.target.value)} />
            </label>
            <label>
              Your answer (kept private) *
              <input required maxLength="300" placeholder="Blue star sticker" value={form.verificationAnswer} onChange={(event) => set('verificationAnswer', event.target.value)} />
            </label>
          </div>
        )}

        <div className="image-upload">
          <div>
            <strong>
              Add photos <span>(up to 3)</span>
            </strong>
            <small>JPEG, PNG, WEBP or GIF · max 5 MB each</small>
          </div>
          <label className="upload-button">
            <ImagePlus size={17} /> Choose photos
            <input type="file" accept="image/*" multiple hidden onChange={(event) => setFiles(Array.from(event.target.files || []).slice(0, 3))} />
          </label>
          {files.length > 0 && (
            <div className="file-list">
              {files.map((file, index) => (
                <span key={`${file.name}-${index}`}>
                  {file.name}
                  <button type="button" onClick={() => setFiles(files.filter((_, fileIndex) => fileIndex !== index))}>
                    <X size={13} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <label className="check-line">
          <input type="checkbox" checked={form.highValue} onChange={(event) => set('highValue', event.target.checked)} />
          <span>
            <strong>This is a high-value item</strong>
            <small>Phones, wallets, laptops, jewelry, etc. A safe handover at campus security will be required.</small>
          </span>
        </label>

        {error && <div className="alert">{error}</div>}

        <div className="form-submit">
          <span>Your college community is ready to help.</span>
          <button className="button button-dark" disabled={busy}>
            {busy ? 'Posting…' : 'Post item'} <ArrowRight size={16} />
          </button>
        </div>
      </form>
    </div>
  );
}
