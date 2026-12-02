---
layout: default
title: "Luis Brena – Publications"
robots: "noindex, nofollow"
sitemap: false
---

## Published and accepted papers

{% for paper in site.data.publications %}
- [{{ paper.title }}]({{ paper.url }}). {{ paper.authors }}. *{{ paper.venue }}*.
{% endfor %}
