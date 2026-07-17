fetch('https://mbg-bandung.pages.dev')
  .then(r => r.text())
  .then(t => {
    const match = t.match(/src="(\/assets\/index-[^"]+\.js)"/);
    if (match) {
      console.log('Script:', match[1]);
      fetch('https://mbg-bandung.pages.dev' + match[1])
        .then(r => r.text())
        .then(js => {
          console.log('API_BASE found in JS?');
          const snippets = js.match(/[\w_]+\="https:\/\/[^"]+"/g) || [];
          console.log(snippets);
        });
    } else {
      console.log('No script found');
    }
  });
