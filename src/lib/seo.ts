export const pageHead = (title: string, description: string) => ({
  meta: [
    { title: `${title} · Production X Control Room` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} · Production X Control Room` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ],
});
