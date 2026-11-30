import type { APIRoute } from 'astro';
import { site } from '../data/site';
import { isProduction } from '../lib/environment';

export const prerender = true;

export const GET: APIRoute = () => {
  const rules = isProduction
    ? `User-agent: *\nAllow: /\n\nSitemap: ${site.origin}/sitemap.xml\n`
    : 'User-agent: *\nDisallow: /\n';
  return new Response(rules, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
