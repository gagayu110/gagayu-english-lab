(() => {
  if (document.body.dataset.focus) return;
  let loading = false;
  function load() {
    if (loading || Gagayu.atlasReady) return;
    loading = true;
    Gagayu.detailStatus('loading');
    const script = document.createElement('script');
    script.async = true;
    script.src = './ATLAS_JS';
    if (location.protocol !== 'file:') script.integrity = 'ATLAS_SRI';
    script.onload = script.onerror = () => {
      loading = false;
      if (!Gagayu.atlasReady) Gagayu.detailStatus('failed');
      script.remove();
    };
    document.head.append(script);
  }
  for (const id of ['atlasRetry', 'detailRetry']) document.getElementById(id).onclick = load;
  load();
})();
