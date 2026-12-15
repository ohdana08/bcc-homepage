// The teaching worksheet passes a public URL via the fragment, never in a request parameter.
if (location.hash.startsWith("#class-url=")) {
  try {
    const url = new URL(decodeURIComponent(location.hash.slice(11)));
    if (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
    ) {
      document.getElementById("url").value = url.href;
      history.replaceState(null, "", "#lab");
      document.getElementById("lab").scrollIntoView();
    }
  } catch {
    /* The existing audit form remains available for manual entry. */
  }
}
