/* =====================================================================
   AI Video Dubbing — floating 3D hero object (Three.js, ES module)
   ===================================================================== */
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

(function () {
  if (window.__AWD_3D_RUNNING__) return;
  window.__AWD_3D_RUNNING__ = true;

  function boot() {
    var hero = document.querySelector(".awd-hero");
    var host = hero ? hero.querySelector(".awd-three") : null;
    if (!host || !window.WebGLRenderingContext) return;

    var w = host.clientWidth || hero.clientWidth;
    var h = host.clientHeight || hero.clientHeight;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    camera.position.set(0, 0, 7);

    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);

    // Core: faceted icosahedron, glassy emissive material
    var coreGeo = new THREE.IcosahedronGeometry(1.5, 1);
    var coreMat = new THREE.MeshStandardMaterial({
      color: 0x7c5cfa,
      emissive: 0x3a2a80,
      emissiveIntensity: 0.55,
      metalness: 0.35,
      roughness: 0.25,
      flatShading: true,
      transparent: true,
      opacity: 0.92,
    });
    var core = new THREE.Mesh(coreGeo, coreMat);
    scene.add(core);

    // Outer wireframe shell, slightly larger, opposite rotation
    var shellGeo = new THREE.IcosahedronGeometry(2.05, 1);
    var shellMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      wireframe: true,
      transparent: true,
      opacity: 0.35,
    });
    var shell = new THREE.Mesh(shellGeo, shellMat);
    scene.add(shell);

    var ambient = new THREE.AmbientLight(0xffffff, 0.55);
    scene.add(ambient);
    var key = new THREE.PointLight(0xa78bfa, 1.4, 20);
    key.position.set(4, 3, 5);
    scene.add(key);
    var rim = new THREE.PointLight(0x22d3ee, 1.1, 20);
    rim.position.set(-4, -2, -3);
    scene.add(rim);

    var mouseX = 0, mouseY = 0;
    document.addEventListener(
      "mousemove",
      function (e) {
        mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
        mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
      },
      { passive: true }
    );

    var clock = new THREE.Clock();
    var io = new IntersectionObserver(
      function (entries) {
        running = entries[0].isIntersecting;
        if (running) animate();
      },
      { threshold: 0.05 }
    );
    var running = true;
    io.observe(hero);

    function animate() {
      if (!running) return;
      requestAnimationFrame(animate);
      var t = clock.getElapsedTime();

      core.rotation.y = t * 0.35;
      core.rotation.x = Math.sin(t * 0.4) * 0.25;
      shell.rotation.y = -t * 0.18;
      shell.rotation.x = Math.cos(t * 0.3) * 0.2;

      var bob = Math.sin(t * 0.9) * 0.18;
      core.position.y = bob;
      shell.position.y = bob;

      camera.position.x += (mouseX * 0.9 - camera.position.x) * 0.04;
      camera.position.y += (-mouseY * 0.6 - camera.position.y) * 0.04;
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
    }
    animate();

    window.addEventListener("resize", function () {
      var nw = host.clientWidth || hero.clientWidth;
      var nh = host.clientHeight || hero.clientHeight;
      if (!nw || !nh) return;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
  }

  if (document.readyState === "complete" || document.readyState === "interactive") {
    setTimeout(boot, 60);
  } else {
    document.addEventListener("DOMContentLoaded", boot);
  }
})();
