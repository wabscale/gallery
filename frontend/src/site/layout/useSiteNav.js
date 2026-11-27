import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useSite } from '../SiteContext';
import { scrollToAnchor } from './sections';

const trimSlash = (path) => path.replace(/\/+$/, '') || '/';

// Navigation to landing sections from anywhere on the site: scrolls when
// already on the landing page, otherwise routes there with a hash that the
// landing page scrolls to once its content is in place.
export const useSiteNav = () => {
  const { link } = useSite();
  const location = useLocation();
  const navigate = useNavigate();
  const home = link('/');
  const onLanding = trimSlash(location.pathname) === trimSlash(home);

  const goToSection = useCallback((anchor) => {
    if (onLanding && scrollToAnchor(anchor)) {
      window.history.replaceState(null, '', `#${anchor}`);
      return;
    }
    navigate(`${home}#${anchor}`);
  }, [onLanding, home, navigate]);

  const goHome = useCallback(() => {
    if (onLanding) window.scrollTo({ top: 0, behavior: 'smooth' });
    else navigate(home);
  }, [onLanding, home, navigate]);

  return { home, onLanding, goToSection, goHome };
};
