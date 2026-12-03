// 3D viewer for cli.ts view — plain browser JavaScript, embedded into the page
// by view.ts. No libraries (the page must work offline): a minimal WebGL
// renderer for axis-aligned boxes. Reads window.SCENE3D (see model3d.ts):
//   { boxes: [{ id, role, min:[x,y,z], size:[sx,sy,sz], hinge? }], markers: [...] }
// in mm, z pointing back. Controls: drag = orbit, right-drag / shift-drag = pan,
// wheel = zoom, double-click = reset.
(function () {
  'use strict';
  var scene = window.SCENE3D;
  var canvas = document.getElementById('v3d');
  if (!scene || !canvas) return;
  var gl = canvas.getContext('webgl', { antialias: true, alpha: false });
  if (!gl) {
    canvas.insertAdjacentHTML('afterend', '<p class="muted">This browser has no WebGL, so the 3D view is not available.</p>');
    canvas.style.display = 'none';
    return;
  }

  // ─── colours by role (RGB 0..1) ───────────────────────────────────────────
  var COLORS = {
    door: [0.86, 0.78, 0.64],
    back: [0.93, 0.9, 0.84],
    fitting: [0.12, 0.12, 0.12],
    default: [0.82, 0.71, 0.53],
  };
  var EDGE = [0.33, 0.26, 0.18];

  // ─── state ────────────────────────────────────────────────────────────────
  var state = { doors: 'closed', back: true, open: 0 }; // open: 0 closed … 1 fully open
  var OPEN_DEG = 100;

  // Scene bounds → orbit centre and default distance.
  var lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  scene.boxes.concat(scene.markers).forEach(function (b) {
    for (var i = 0; i < 3; i++) {
      lo[i] = Math.min(lo[i], b.min[i]);
      hi[i] = Math.max(hi[i], b.min[i] + b.size[i]);
    }
  });
  var centre = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, -(lo[2] + hi[2]) / 2];
  var radius = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2;
  var cam;
  function resetCamera() {
    cam = { yaw: -0.6, pitch: 0.28, dist: radius * 3.9, pan: [0, 0, 0] };
  }
  resetCamera();

  // ─── shaders ──────────────────────────────────────────────────────────────
  var VS =
    'attribute vec3 p; attribute vec3 n; attribute vec4 c;' +
    'uniform mat4 mvp; varying vec3 vn; varying vec4 vc;' +
    'void main(){ gl_Position = mvp * vec4(p,1.0); vn = n; vc = c; }';
  var FS =
    'precision mediump float; varying vec3 vn; varying vec4 vc; uniform float lit;' +
    'void main(){' +
    '  vec3 L1 = normalize(vec3(0.45, 0.8, 0.55)); vec3 L2 = normalize(vec3(-0.6, 0.3, 0.4));' +
    '  float d = 0.62 + 0.33*max(dot(vn,L1),0.0) + 0.18*max(dot(vn,L2),0.0);' +
    '  vec3 col = mix(vc.rgb, vc.rgb*d, lit);' +
    '  gl_FragColor = vec4(col, vc.a);' +
    '}';
  function shader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  var prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  var loc = {
    p: gl.getAttribLocation(prog, 'p'),
    n: gl.getAttribLocation(prog, 'n'),
    c: gl.getAttribLocation(prog, 'c'),
    mvp: gl.getUniformLocation(prog, 'mvp'),
    lit: gl.getUniformLocation(prog, 'lit'),
  };

  // ─── geometry ─────────────────────────────────────────────────────────────
  // A box's 8 corners in GL space (z flipped so the front faces the viewer),
  // optionally swung about a vertical hinge axis (doors).
  function corners(b) {
    var x0 = b.min[0], y0 = b.min[1], z0 = -b.min[2];
    var x1 = x0 + b.size[0], y1 = y0 + b.size[1], z1 = z0 - b.size[2];
    var pts = [];
    for (var i = 0; i < 8; i++) pts.push([i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0]);
    if (b.role === 'door' && b.hinge && state.open > 0) {
      // Axis: the door's hinge edge at its back face (the carcass front).
      var ax = b.hinge === 'left' ? x0 : x1, az = z1;
      var a = (b.hinge === 'left' ? -1 : 1) * state.open * OPEN_DEG * Math.PI / 180;
      var ca = Math.cos(a), sa = Math.sin(a);
      pts = pts.map(function (q) {
        var dx = q[0] - ax, dz = q[2] - az;
        return [ax + dx * ca + dz * sa, q[1], az - dx * sa + dz * ca];
      });
    }
    return pts;
  }
  var FACES = [ // corner indices (counter-clockwise from outside) — box faces
    [0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5],
  ];
  var EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

  function visible(b) {
    if (b.role === 'door' && state.doors === 'hidden') return false;
    if (b.role === 'back' && !state.back) return false;
    return true;
  }

  function build() {
    var tri = [], line = [];
    scene.boxes.concat(scene.markers).forEach(function (b) {
      if (!visible(b)) return;
      var c = COLORS[b.role] || COLORS.default;
      var alpha = 1;
      var pts = corners(b);
      FACES.forEach(function (f) {
        var a = pts[f[0]], bb = pts[f[1]], cc = pts[f[2]], d = pts[f[3]];
        var u = [bb[0] - a[0], bb[1] - a[1], bb[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
        var nrm = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        var len = Math.hypot(nrm[0], nrm[1], nrm[2]) || 1;
        // Corner order is not consistent across faces; point the normal away from the box centre.
        var mid = [(a[0] + cc[0]) / 2, (a[1] + cc[1]) / 2, (a[2] + cc[2]) / 2];
        var ctr = pts.reduce(function (s, q) { return [s[0] + q[0] / 8, s[1] + q[1] / 8, s[2] + q[2] / 8]; }, [0, 0, 0]);
        var out = (mid[0] - ctr[0]) * nrm[0] + (mid[1] - ctr[1]) * nrm[1] + (mid[2] - ctr[2]) * nrm[2];
        var s = out < 0 ? -1 / len : 1 / len;
        nrm = [nrm[0] * s, nrm[1] * s, nrm[2] * s];
        [a, bb, cc, a, cc, d].forEach(function (q) { tri.push(q[0], q[1], q[2], nrm[0], nrm[1], nrm[2], c[0], c[1], c[2], alpha); });
      });
      if (b.role !== 'fitting') {
        EDGES.forEach(function (e) {
          [pts[e[0]], pts[e[1]]].forEach(function (q) { line.push(q[0], q[1], q[2], 0, 0, 1, EDGE[0], EDGE[1], EDGE[2], 1); });
        });
      }
    });
    return { tri: new Float32Array(tri), line: new Float32Array(line) };
  }

  var triBuf = gl.createBuffer(), lineBuf = gl.createBuffer();
  var counts = { tri: 0, line: 0 };
  function upload() {
    var g = build();
    gl.bindBuffer(gl.ARRAY_BUFFER, triBuf);
    gl.bufferData(gl.ARRAY_BUFFER, g.tri, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf);
    gl.bufferData(gl.ARRAY_BUFFER, g.line, gl.DYNAMIC_DRAW);
    counts.tri = g.tri.length / 10;
    counts.line = g.line.length / 10;
  }

  // ─── matrices (column-major) ──────────────────────────────────────────────
  function mul(a, b) {
    var r = new Array(16);
    for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) {
      var s = 0;
      for (var k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k];
      r[i * 4 + j] = s;
    }
    return r;
  }
  function perspective(fovy, aspect, near, far) {
    var f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
  }
  function lookAt(eye, at, up) {
    var z = norm([eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]]);
    var x = norm(cross(up, z)), y = cross(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
      -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
  }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

  function eyeAndTarget() {
    var target = [centre[0] + cam.pan[0], centre[1] + cam.pan[1], centre[2] + cam.pan[2]];
    var cp = Math.cos(cam.pitch);
    var eye = [target[0] + cam.dist * cp * Math.sin(cam.yaw), target[1] + cam.dist * Math.sin(cam.pitch), target[2] + cam.dist * cp * Math.cos(cam.yaw)];
    return { eye: eye, target: target };
  }

  // ─── draw ─────────────────────────────────────────────────────────────────
  function attribs(buf) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    var stride = 40;
    gl.enableVertexAttribArray(loc.p); gl.vertexAttribPointer(loc.p, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(loc.n); gl.vertexAttribPointer(loc.n, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(loc.c); gl.vertexAttribPointer(loc.c, 4, gl.FLOAT, false, stride, 24);
  }
  function draw() {
    var dpr = window.devicePixelRatio || 1;
    var w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0.965, 0.972, 0.98, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    var et = eyeAndTarget();
    var mvp = mul(perspective(35 * Math.PI / 180, w / h, radius * 0.05, radius * 20), lookAt(et.eye, et.target, [0, 1, 0]));
    gl.uniformMatrix4fv(loc.mvp, false, new Float32Array(mvp));
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1, 1);
    gl.uniform1f(loc.lit, 1);
    attribs(triBuf);
    gl.drawArrays(gl.TRIANGLES, 0, counts.tri);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.uniform1f(loc.lit, 0);
    attribs(lineBuf);
    gl.drawArrays(gl.LINES, 0, counts.line);
  }
  var pending = false;
  function redraw() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () { pending = false; draw(); });
  }

  // ─── interaction ──────────────────────────────────────────────────────────
  var drag = null;
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  canvas.addEventListener('pointerdown', function (e) {
    drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    if (drag.pan) {
      var s = cam.dist / canvas.clientHeight * 0.9;
      var right = [Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)];
      cam.pan[0] -= right[0] * dx * s; cam.pan[2] -= right[2] * dx * s;
      cam.pan[1] += dy * s;
    } else {
      cam.yaw -= dx * 0.008;
      cam.pitch = Math.max(-1.4, Math.min(1.4, cam.pitch + dy * 0.008));
    }
    redraw();
  });
  canvas.addEventListener('pointerup', function () { drag = null; });
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    cam.dist = Math.max(radius * 0.3, Math.min(radius * 12, cam.dist * Math.exp(e.deltaY * 0.0012)));
    redraw();
  }, { passive: false });
  canvas.addEventListener('dblclick', function () { resetCamera(); redraw(); });
  window.addEventListener('resize', redraw);

  // Toolbar: data-doors="closed|open|hidden", data-back toggle, data-view="front|iso".
  var animating = null;
  function animateOpen(target) {
    var from = state.open, t0 = performance.now();
    if (animating) cancelAnimationFrame(animating);
    (function step(now) {
      var k = Math.min(1, (now - t0) / 450);
      state.open = from + (target - from) * (1 - Math.pow(1 - k, 3));
      upload(); draw();
      animating = k < 1 ? requestAnimationFrame(step) : null;
    })(t0);
  }
  function setActive(group, value) {
    document.querySelectorAll('[data-' + group + ']').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-' + group) === String(value));
    });
  }
  document.querySelectorAll('[data-doors]').forEach(function (b) {
    b.addEventListener('click', function () {
      var v = b.getAttribute('data-doors');
      state.doors = v === 'hidden' ? 'hidden' : 'shown';
      setActive('doors', v);
      if (v === 'hidden') { upload(); redraw(); } else animateOpen(v === 'open' ? 1 : 0);
    });
  });
  document.querySelectorAll('[data-back]').forEach(function (b) {
    b.addEventListener('click', function () {
      state.back = !state.back;
      b.classList.toggle('on', state.back);
      upload(); redraw();
    });
  });
  document.querySelectorAll('[data-view]').forEach(function (b) {
    b.addEventListener('click', function () {
      var v = b.getAttribute('data-view');
      resetCamera();
      if (v === 'front') { cam.yaw = 0; cam.pitch = 0.05; }
      if (v === 'back') { cam.yaw = Math.PI; cam.pitch = 0.1; }
      redraw();
    });
  });

  upload();
  draw();
  window.__view3d = { state: state, cam: cam, counts: counts, redraw: function () { upload(); draw(); } };
})();
