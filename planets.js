// One WebGL renderer shared by the map, the articles and the travelling planet.
// The original illustrations remain in the document as a static fallback.
function createPlanetModels(reduced) {
  const surface = document.createElement('canvas');
  const gl = surface.getContext('webgl2', {alpha:true, antialias:true});
  if (!gl) return;

  const vertex = `#version 300 es
    precision highp float;
    layout(location=0) in vec2 uv;
    uniform highp int kind;
    uniform float spin;
    uniform vec4 orientation;
    uniform vec2 hover;
    out vec3 world, local, relief;
    out vec2 grid;
    mat2 rotate(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }

    vec3 orient(vec3 p) {
      vec3 axis = orientation.xyz;
      p += 2. * cross(axis, cross(axis, p) + orientation.w * p);
      p.xz = rotate(-hover.x) * p.xz;
      p.yz = rotate(hover.y) * p.yz;
      return p;
    }

    void main() {
      float u = uv.x * 6.2831853;
      float v = (uv.y - .5) * 3.14159265;
      vec3 p;
      relief = vec3(0.);
      if (kind == 1) {
        // A torus, with a slow precession about its inclined axis.
        v *= 2.;
        p = vec3((.665 + .31 * cos(v)) * vec2(cos(u), sin(u)), .31 * sin(v));
        local = p;
        grid = uv * vec2(68., 28.);
        p.xy = rotate(spin) * p.xy;
        p.yz = rotate(-.77 + .26 * sin(1.7 * spin)) * p.yz;
        p.xy = rotate(.62 + .32 * sin(spin)) * p.xy;
      } else {
        // Align mesh columns with the spiral so its silhouette stays smooth in motion.
        float phase = u * 26.;
        if (kind == 3) u -= .99 * sin(v);
        p = vec3(cos(u)*cos(v), sin(v), sin(u)*cos(v));
        local = p;
        grid = uv * vec2(30., 15.);
        if (kind == 3) {
          // A fluted sphere with a helical ridge running from pole to pole.
          float flute = max(.001, .5 + .5 * cos(phase));
          // Smooth the lighting along each rib using the surface tangents.
          vec3 east = vec3(-sin(u), 0., cos(u));
          vec3 north = cross(east, p);
          float slope = .51 * sin(phase) * .68 * pow(flute, -.32);
          relief = p + slope * (east + .99 * cos(v) * cos(v) * north);
          p *= .951 + .039 * pow(flute, .68) * cos(v);
        } else {
          p *= .978;
        }
        p.xz = rotate(spin) * p.xz;
        p.yz = rotate(kind == 3 ? .53 : .42) * p.yz;
        if (kind == 3) {
          p.xy = rotate(-.45) * p.xy;
          relief.xz = rotate(spin) * relief.xz;
          relief.yz = rotate(.53) * relief.yz;
          relief.xy = rotate(-.45) * relief.xy;
        }
      }
      world = orient(p);
      relief = orient(relief);
      gl_Position = vec4(world.xy, -world.z * .85, 1.);
    }`;

  const fragment = `#version 300 es
    precision highp float;
    uniform highp int kind;
    in vec3 world, local, relief;
    in vec2 grid;
    out vec4 colour;
    float ink(float value, float width) {
      float edge = max(fwidth(value), .0001);
      return 1. - smoothstep(width - .52 * edge, width + .52 * edge, abs(fract(value + .5) - .5));
    }
    void main() {
      vec3 normal = normalize(cross(dFdx(world), dFdy(world)));
      vec3 sun = normalize(vec3(-.44, .7, .75));
      float light = clamp(.48 + .54 * dot(sun, normal), 0., 1.);
      vec3 rust = vec3(.695, .207, .057);
      vec3 cream = vec3(1., .878, .69);
      vec3 clay = vec3(.60, .186, .038);
      vec3 paint;
      if (kind < 2) {
        float line = max(ink(grid.x, .041), ink(grid.y, .041));
        if (kind == 0) {
          paint = mix(vec3(1., .78, .54), vec3(1., .931, .829), light);
          line = max(line, 1. - smoothstep(.09, .18, normal.z));
        } else {
          float cavity = smoothstep(.32, .78, length(local.xy));
          paint = mix(clay, cream, light * (.52 + .48 * cavity));
        }
        paint = mix(paint, rust * (.74 + .26 * light), line);
      } else if (kind == 2) {
        // Evaluate the topographic bands on the sphere, including its far side.
        vec3 p = local;
        float field = 8. * p.y + 1.42 * sin(4.6*p.x + 2.3*p.z + 1.8*sin(3.2*p.y))
                    + .95 * cos(5.*p.y - 2.4*p.x + 3.4*p.z) + .36 * sin(8.*p.z + 2.*p.x);
        float line = ink(field, .054 + .075 * pow(.5 + .5*cos(field*1.57), 6.));
        paint = mix(mix(clay, vec3(1.,.823,.568), light), rust, line);
      } else {
        normal = normalize(relief);
        float shade = .5 + .5 * dot(normal, normalize(vec3(-.5,.85,.21)));
        paint = mix(vec3(.39,.103,.015), vec3(1.,.72,.42), smoothstep(.1,1.,shade));
        paint += .18 * pow(max(0., dot(normal, normalize(sun + vec3(0,0,1)))), 16.);
      }
      colour = vec4(paint, 1.);
    }`;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const kind = gl.getUniformLocation(program, 'kind');
  const spin = gl.getUniformLocation(program, 'spin');
  const orientation = gl.getUniformLocation(program, 'orientation');
  const hover = gl.getUniformLocation(program, 'hover');
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.SCISSOR_TEST);
  surface.width = surface.height = 768;

  // Indexed latitude/longitude meshes, with extra samples for the spiral relief.
  function mesh(columns, rows) {
    const points = [], indices = [];
    for (let y = 0; y <= rows; y++) {
      for (let x = 0; x <= columns; x++) {
        points.push(x / columns, y / rows);
        if (!x || !y) continue;
        const i = y * (columns + 1) + x;
        const j = i - columns - 1;
        indices.push(j-1, j, i, j-1, i, i-1);
      }
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    return {vao, count:indices.length};
  }

  const round = mesh(112, 64);
  const spiral = mesh(416, 80);
  const models = new Map();
  const visible = new Set();
  const names = ['research', 'building', 'podcast', 'writing'];
  const speeds = [.102, .16, -.133, .114];
  const angles = [0, 0, 0, 0];
  const controls = names.map(() => ({
    rotation:[0, 0, 0, 1], x:0, y:0, aimX:0, aimY:0, vx:0, vy:0, held:false
  }));
  let travelling;
  let previous = 0, frame = 0;

  function draw(canvas, model) {
    const {index, context} = model;
    const {width, height} = canvas;
    const geometry = index === 3 ? spiral : round;
    gl.bindVertexArray(geometry.vao);
    gl.viewport(0, 0, width, height);
    gl.scissor(0, 0, width, height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1i(kind, index);
    gl.uniform1f(spin, angles[index]);
    const control = controls[index];
    gl.uniform4fv(orientation, control.rotation);
    gl.uniform2f(hover, control.x, control.y);
    gl.drawElements(gl.TRIANGLES, geometry.count, gl.UNSIGNED_SHORT, 0);
    context.globalCompositeOperation = 'copy';
    context.drawImage(surface, 0, surface.height - height, width, height, 0, 0, width, height);
  }

  function tick(now) {
    frame = 0;
    if (reduced.matches || document.hidden || (!visible.size && !travelling)) return;
    frame = requestAnimationFrame(tick);
    if (!travelling && !controls.some(c => c.held || Math.hypot(c.vx, c.vy) > .3) && now - previous < 32) return;
    const dt = Math.min(now - previous, 80) / 1000;
    previous = now;
    controls.forEach((c, i) => {
      const ease = 1 - Math.exp(-dt * 12);
      c.x += (c.aimX - c.x) * ease;
      c.y += (c.aimY - c.y) * ease;
      if (c.held) return;
      angles[i] += dt * speeds[i];
      if (Math.hypot(c.vx, c.vy) > .005) {
        const decay = Math.exp(-dt * 3.8);
        rotatePlanet(c, c.vx * (1-decay)/3.8, c.vy * (1-decay)/3.8);
        c.vx *= decay;
        c.vy *= decay;
      }
    });
    if (travelling) {
      const t = Math.min(1, (now - travelling.start) / travelling.duration);
      const turn = t*t*(3 - 2*t);
      angles[travelling.index] += (turn - travelling.last) * travelling.arc;
      travelling.last = turn;
      draw(travelling.canvas, travelling);
    } else {
      for (const canvas of visible) draw(canvas, models.get(canvas));
    }
  }

  function resume() {
    if (!frame) frame = requestAnimationFrame(tick);
  }
  const visibility = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
    }
    resume();
  });
  const resize = new ResizeObserver(entries => {
    for (const {target, contentRect} of entries) {
      if (!contentRect.width) continue;
      const ratio = Math.min(2, 768 / contentRect.width);
      target.width = Math.round(contentRect.width * ratio);
      target.height = Math.round(contentRect.height * ratio);
      draw(target, models.get(target));
    }
  });
  for (const [index, name] of names.entries()) {
    for (const img of document.querySelectorAll('.planet.' + name + ' img, .page-' + name + ' .orbit-art img')) {
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      canvas.className = 'planet-model';
      models.set(canvas, {index, context:canvas.getContext('2d')});
      bindPlanetControls(canvas, controls[index]);
      img.before(canvas);
      visibility.observe(canvas);
      resize.observe(canvas);
    }
  }
  document.addEventListener('visibilitychange', resume);
  reduced.addEventListener('change', resume);
  surface.addEventListener('webglcontextlost', () => {
    visibility.disconnect();
    resize.disconnect();
    visible.clear();
    models.forEach((_, canvas) => canvas.remove());
  });

  return function animate(source, canvas, reverse, duration) {
    const {index} = models.get(source);
    canvas.width = 768;
    canvas.height = Math.round(768 * source.height / source.width);
    travelling = {canvas, index, context:canvas.getContext('2d'), start:performance.now(),
      duration, last:0, arc:(reverse ? -1 : 1) * [.58, 1.22, -1.5, .76][index]};
    draw(canvas, travelling);
    resume();
    return () => {
      travelling = null;
      for (const [target, model] of models) {
        if (model.index === index) draw(target, model);
      }
    };
  };
}

// Compose a turn about the screen-space drag axis with the existing orientation.
// A unit quaternion keeps successive horizontal and vertical turns independent.
function rotatePlanet(control, dx, dy) {
  const angle = Math.hypot(dx, dy);
  if (!angle) return;
  const scale = Math.sin(angle / 2) / angle;
  const a = dy * scale, b = dx * scale, c = Math.cos(angle / 2);
  const [x, y, z, w] = control.rotation;
  control.rotation = [
    c*x + a*w + b*z, c*y + b*w - a*z, c*z + a*y - b*x, c*w - a*x - b*y
  ];
}

function bindPlanetControls(canvas, control) {
  let drag;
  let suppressClick = false;
  const resetHover = () => { control.aimX = control.aimY = 0; };
  function aim(event) {
    if (event.pointerType === 'touch') return;
    const rect = canvas.getBoundingClientRect();
    control.aimX = ((event.clientX - rect.left) / rect.width - .5) * .68;
    control.aimY = ((event.clientY - rect.top) / rect.height - .5) * .68;
  }

  canvas.addEventListener('pointerenter', aim);
  canvas.addEventListener('pointerleave', resetHover);
  canvas.addEventListener('dragstart', event => event.preventDefault());
  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.altKey || event.shiftKey) return;
    suppressClick = false;
    canvas.setPointerCapture(event.pointerId);
    drag = {id:event.pointerId, x:event.clientX, y:event.clientY, time:event.timeStamp,
      radians:2.8 / canvas.clientWidth, moved:false};
    control.held = true;
    control.vx = control.vy = 0;
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag) return aim(event);
    if (event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < (event.pointerType === 'touch' ? 8 : 5)) return;
    drag.moved = true;
    const x = dx * drag.radians, y = dy * drag.radians;
    rotatePlanet(control, x, y);
    const dt = Math.max(.008, (event.timeStamp - drag.time) / 1000);
    const rate = Math.min(1 / dt, 8 / Math.hypot(x, y));
    control.vx = .36 * control.vx + .64 * x * rate;
    control.vy = .36 * control.vy + .64 * y * rate;
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.time = event.timeStamp;
  });

  function release(event) {
    if (!drag || event.pointerId !== drag.id) return;
    suppressClick = drag.moved;
    if (event.type !== 'pointerup' || event.timeStamp - drag.time > 90) control.vx = control.vy = 0;
    drag = null;
    control.held = false;
    resetHover();
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('lostpointercapture', release);
  // A captured pointer can still dispatch a click even after travelling off the link.
  canvas.addEventListener('click', event => {
    if (!suppressClick || !event.detail) return;
    suppressClick = false;
    event.preventDefault();
    event.stopPropagation();
  });
}
