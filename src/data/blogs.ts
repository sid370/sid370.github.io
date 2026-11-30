export interface BlogPost {
  title: string;
  url: string;
  publication: 'Medium';
  category: 'agents' | 'systems';
  topic: string;
  date: string;
  dateLabel: string;
  summary: string;
}

export const blogs: BlogPost[] = [
  {
    title: 'Sandboxing Untrusted Code with Bubblewrap',
    url: 'https://siddhanttiwary.medium.com/sandboxing-untrusted-code-with-bubblewrap-52ab55d113b1',
    publication: 'Medium',
    category: 'agents',
    topic: 'Execution & boundaries',
    date: '2026-05-09',
    dateLabel: 'May 2026',
    summary: 'Compare host and sandboxed shell commands to see how Bubblewrap controls file and network access, and where its protection ends.',
  },
  {
    title: 'Two Cents: Redis Cache Invalidations',
    url: 'https://siddhanttiwary.medium.com/two-cents-redis-cache-invalidations-880c6bc7ea45',
    publication: 'Medium',
    category: 'systems',
    topic: 'Backend systems',
    date: '2025-05-02',
    dateLabel: 'May 2025',
    summary: 'Three ways to invalidate Redis caches: manual deletion, request-scoped tracking, and tag-based decorators. Python examples show the maintenance tradeoffs of each.',
  },
];
