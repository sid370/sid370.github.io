interface Site {
  title: string;
  description: string;
  origin: string;
  author: { name: string; email: string };
  socialLinks: { icon: string; label: string; url: string }[];
  analytics: {
    ahrefs: { enabled: boolean; key: string };
    cloudflare: { mode: 'disabled' | 'automatic' | 'manual'; token: string };
  };
  verification: { google: string; bing: string };
}

export const site: Site = {
  title: 'Siddhant Tiwary',
  description: 'Siddhant Tiwary — software engineer and tinkerer in Bengaluru. Writing, side projects, and experiments with systems and ideas.',
  origin: 'https://siddhanttiwary.xyz',
  author: { name: 'Siddhant Tiwary', email: 'siddhanttiwary30@gmail.com' },
  socialLinks: [
    { icon: 'github', label: 'GitHub', url: 'https://github.com/sid370' },
    { icon: 'linkedin', label: 'LinkedIn', url: 'https://www.linkedin.com/in/siddhanttiwary/' },
    { icon: 'x', label: 'X', url: 'https://x.com/tiwary_siddhant' },
    { icon: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/tiwarysiddhant/' },
  ],
  analytics: {
    ahrefs: { enabled: true, key: 'bQA8HafBsPmvA5NiJ5WZ6Q' },
    // Manual insertion and Cloudflare's dashboard injection are alternatives.
    // This is a public Web Analytics site token, never an API token.
    cloudflare: { mode: 'disabled', token: '' },
  },
  verification: { google: '', bing: '' },
};
