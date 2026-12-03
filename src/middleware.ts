import { defineMiddleware } from 'astro:middleware';

const HTML_PAGES = new Set(['/projects.html', '/services.html', '/about.html', '/contact.html']);

export const onRequest = defineMiddleware((context, next) => {
  const { pathname } = context.url;
  if (pathname === '/index.html') return context.rewrite('/');
  if (HTML_PAGES.has(pathname)) {
    return context.rewrite(pathname.slice(0, -5));
  }
  return next();
});
