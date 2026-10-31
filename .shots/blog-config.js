/* Dev only: blog configuration — author info, newsletter, social share.
   Used by gen-blog-features.js to inject article enhancements. */

module.exports = {
  author: {
    name: "Vinod Kumar Rodda",
    bio: "Operator of Toolbench. Builds browser-based calculators and utility tools that run entirely in your tab — nothing you paste ever leaves your device.",
    url: "https://tools.devstackio.com/about.html",
    avatar: "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2248%22%20height%3D%2248%22%20viewBox%3D%220%200%2048%2048%22%3E%3Crect%20width%3D%2248%22%20height%3D%2248%22%20rx%3D%2212%22%20fill%3D%22%23394e6c%22%2F%3E%3Ccircle%20cx%3D%2224%22%20cy%3D%2224%22%20r%3D%2210%22%20fill%3D%22%23f77f00%22%2F%3E%3C%2Fsvg%3E"
  },

  newsletter: null,

  social: {
    title: "Share this article",
    networks: ["twitter", "linkedin", "hackernews", "email", "copy"]
  },

  calloutVariants: {
    tip: { label: "Tip", color: "var(--signal)" },
    warning: { label: "Warning", color: "var(--accent)" },
    note: { label: "Note", color: "var(--ink-faint)" },
    key: { label: "Key takeaway", color: "var(--ok)" }
  }
};
