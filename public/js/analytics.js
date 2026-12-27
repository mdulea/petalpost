window.va =
  window.va ||
  function () {
    (window.vaq = window.vaq || []).push(arguments);
  };

window.va('beforeSend', function (event) {
  return Object.assign({}, event, { url: event.url.split('#')[0] });
});
