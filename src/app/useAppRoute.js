import { useEffect, useState } from 'react';
import { routeFromPath, routes } from './routes.js';

export default function useAppRoute() {
  const [route, setRoute] = useState(() => routeFromPath(window.location.pathname));

  useEffect(() => {
    if (!routes.some(item => item.path === window.location.pathname)) {
      window.history.replaceState({}, '', route.path);
    }

    const handlePopState = () => {
      setRoute(routeFromPath(window.location.pathname));
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  function navigate(routeId) {
    const nextRoute = routes.find(item => item.id === routeId);
    if (!nextRoute) return;

    if (window.location.pathname !== nextRoute.path) {
      window.history.pushState({}, '', nextRoute.path);
    }

    setRoute(nextRoute);
  }

  return { route, navigate };
}
