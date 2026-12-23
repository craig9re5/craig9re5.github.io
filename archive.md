---
layout: null
permalink: /archive/
sitemap: false
---
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <link rel="canonical" href="{{ '/notes/' | absolute_url }}">
    <meta http-equiv="refresh" content="0; url={{ '/notes/' | relative_url }}">
    <title>Redirecting to Notes…</title>
    <script>
      (function () {
        var target = {{ '/notes/' | relative_url | jsonify }};
        window.location.replace(target + window.location.search + window.location.hash);
      })();
    </script>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        font-family: system-ui, -apple-system, sans-serif;
        background: #faf9f6;
        color: #1c1c1e;
      }
      @media (prefers-color-scheme: dark) {
        body { background: #0f1012; color: #ebe9e4; }
      }
      a { color: inherit; text-underline-offset: 3px; }
    </style>
  </head>
  <body>
    <p>Moved to <a href="{{ '/notes/' | relative_url }}">Notes</a>.</p>
  </body>
</html>
