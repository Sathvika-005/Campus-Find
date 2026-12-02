import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '../api';
import { Bell, Check, ArrowRight } from 'lucide-react';

export default function Notifications() {
  const [list, setList] = useState([]);
  const [error, setError] = useState('');

  const load = () =>
    api
      .get('/notifications')
      .then((response) => setList(response.data.notifications))
      .catch((err) => setError(errorMessage(err)));

  useEffect(() => {
    load();
  }, []);

  const notifyLayout = () => window.dispatchEvent(new Event('campusfind:notifications'));

  const markAll = async () => {
    try {
      await api.patch('/notifications/read-all');
      await load();
      notifyLayout();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const open = async (notification) => {
    if (notification.read) return;
    try {
      await api.patch(`/notifications/${notification._id}/read`);
      await load();
      notifyLayout();
    } catch {
      // Navigation should continue even if the read receipt fails.
    }
  };

  const unread = list.filter((notification) => !notification.read).length;

  return (
    <div className="container page-wrap">
      <div className="page-heading">
        <div className="eyebrow">CAMPUS UPDATES</div>
        <h1>Your notifications.</h1>
        <p>Little updates about your lost-and-found activity.</p>
      </div>
      <div className="notif-panel">
        <div className="notif-header">
          <span>{unread} unread</span>
          <button className="text-link" onClick={markAll} disabled={!unread}>
            Mark all as read <Check size={15} />
          </button>
        </div>
        {error && <div className="alert">{error}</div>}
        {list.map((notification) => (
          <Link
            to={notification.link || '/dashboard'}
            key={notification._id}
            className={`notif-row ${notification.read ? '' : 'unread'}`}
            onClick={() => open(notification)}
          >
            <span className="notif-icon">
              <Bell size={17} />
            </span>
            <span>
              <strong>{notification.title}</strong>
              <small>{notification.message}</small>
              <time>{new Date(notification.createdAt).toLocaleString()}</time>
            </span>
            <ArrowRight size={16} />
          </Link>
        ))}
        {!list.length && (
          <div className="empty-card">
            <Bell />
            <h3>All caught up.</h3>
            <p>Updates about claims and possible matches will show up here.</p>
          </div>
        )}
      </div>
    </div>
  );
}
