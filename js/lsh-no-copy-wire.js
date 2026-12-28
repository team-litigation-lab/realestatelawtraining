/* 🛡 lsh-no-copy-wire.js — tells js/lsh-no-copy.js who is signed in on this course engine.
   A trainee's session (state.traineeId, not an admin) turns the trainee protections on, with the trainee's name in the
   watermark; an admin or trainer (state.isAdmin, including one looking at a trainee's records) and the signed-out sign-in
   screen leave the page unrestricted. It follows every render(), so a sign-in, a restored session, a Portal ticket and
   Sign out (logout() renders the sign-in screen) all settle it. Load it after the engine and js/lsh-no-copy.js.
   The same file is in every LSH course repo built on this engine; change it in all of them. */
(function () {
  "use strict";
  if (!window.lshNoCopy || typeof window.render !== "function") return;
  var last = "";
  function sync() {
    var s; try { s = state; } catch (e) { return; }
    var role = "", name = "";
    if (s && s.isAdmin) role = "trainer";
    else if (s && s.traineeId && s.view !== "login") {
      role = "trainee";
      name = (s.trainee && s.trainee.name) || String(s.traineeId).split("--")[0];
    }
    var key = role + "|" + name;
    if (key === last) return;
    last = key;
    window.lshNoCopy.setUser(role ? { role: role, name: name } : null);
  }
  var render0 = window.render;
  window.render = function () {
    var r = render0.apply(this, arguments);
    sync();
    return r;
  };
  sync();
})();
