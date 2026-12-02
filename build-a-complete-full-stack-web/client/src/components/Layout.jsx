import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Bell, Plus, Search, Shield, SunMoon, LogOut, Menu } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useEffect, useState } from 'react';
import { api } from '../api';

export default function Layout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [unread, setUnread] = useState(0);
  const [dark, setDark] = useState(() => {
    const stored = localStorage.getItem('campusfind_dark');
    return stored ? stored === 'true' : window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ?? false;
  });
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('campusfind_dark', String(dark));
  }, [dark]);

  useEffect(() => {
    if (!user) {
      setUnread(0);
      return undefined;
    }

    let active = true;
    const refresh = () => {
      api
        .get('/notifications')
        .then((response) => {
          if (active) setUnread(response.data.notifications.filter((notification) => !notification.read).length);
        })
        .catch(() => {});
    };

    refresh();
    const timer = setInterval(refresh, 30000);
    window.addEventListener('campusfind:notifications', refresh);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('campusfind:notifications', refresh);
    };
  }, [user]);

  const signout = () => {
    logout();
    nav('/');
  };

  return (
    <div className="min-h-screen">
      <header className="topbar">
        <div className="container navrow">
          <Link to="/" className="brand" aria-label="CampusFind home">
            <span className="brand-icon brand-image">
              <img src="/campusfind-logo.png" alt="" aria-hidden="true" />
            </span>
            campus<span>find</span>
          </Link>
          <nav className={`navlinks ${menu ? 'open' : ''}`} aria-label="Main navigation">
            {user && (
              <NavLink to="/browse" onClick={() => setMenu(false)}>
                Lost &amp; found
              </NavLink>
            )}
            {user && (
              <NavLink to="/dashboard" onClick={() => setMenu(false)}>
                My dashboard
              </NavLink>
            )}
            {user?.role === 'admin' && (
              <NavLink to="/admin" onClick={() => setMenu(false)}>
                <Shield size={15} /> Admin
              </NavLink>
            )}
          </nav>
          <div className="nav-actions">
            <button className="icon-btn" title="Toggle dark mode" aria-label="Toggle dark mode" onClick={() => setDark(!dark)}>
              <SunMoon size={18} />
            </button>
            {user ? (
              <>
                <Link className="icon-btn relative" title="Notifications" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} to="/notifications">
                  <Bell size={18} />
                  {unread > 0 && <i className="badge-dot" />}
                </Link>
                <Link to="/post" className="button button-dark button-small">
                  <Plus size={16} /> Post item
                </Link>
                <button className="avatar" title="Sign out" aria-label={`Sign out ${user.name || ''}`} onClick={signout}>
                  {user.name?.[0]}
                  <span className="logout-tip">
                    <LogOut size={13} /> Sign out
                  </span>
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="button button-ghost button-small">
                  Log in
                </Link>
                <Link to="/register" className="button button-dark button-small">
                  Join campus
                </Link>
              </>
            )}
            <button className="icon-btn mobile-menu" aria-label="Toggle navigation menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
              <Menu size={19} />
            </button>
          </div>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="footer">
        <div className="container footrow">
          <div>
            <Link to="/" className="brand">
              <span className="brand-icon brand-image">
                <img src="/campusfind-logo.png" alt="" aria-hidden="true" />
              </span>
              campus<span>find</span>
            </Link>
            <p>A little less lost, a lot more found.</p>
          </div>
          <span>Built for our campus community · {new Date().getFullYear()}</span>
          <Link to="/browse">
            Explore listings <Search size={14} />
          </Link>
        </div>
      </footer>
    </div>
  );
}
