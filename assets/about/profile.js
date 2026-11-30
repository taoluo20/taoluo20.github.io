/* Shared by the static page generator and the portfolio router. */
(() => {
  const copy = {
    en: {
      about: 'About me', languages: 'Page language', role: 'FX Artist / Technical Artist',
      bio: 'I study visual effects and technical animation at SCAD in Savannah. I work with procedural skies, particles, and volumes. When I take photographs, I like seeing how much movement the camera can hold in a single exposure. That question found its way into my star trails.',
      reel: 'Watch my reel', resumes: 'Download a résumé',
      skyType: 'Star Trails', skyAlt: 'Star Trails, ten-second render',
      experiment: 'I set the star density in Houdini and let the trails grow in Unreal. This ten-second shot condenses an hour of virtual exposure against a fixed sky gradient.',
      viewSky: 'View Star Trails', current: 'Current production', film: 'VFX Capstone Short Film', credit: 'Procedural Lead',
      time: 'September 2026 – present', capstone: 'I work with the director and FX team on the film’s procedural shots. For Orbital Debris, I set up the motion of satellites and debris in Blender, then shaped Earth’s volumetric clouds with side lighting in Houdini and rendered the shot in Karma XPU. I’m also adapting a VEX night sky and testing a crystal explosion in Pyro.',
      studies: 'Selected studies', pyroText: 'I adjusted density and emission on a cached simulation to give the burst a thin, bright rim while keeping its motion intact.',
      pyroLink: 'Read the FX breakdown', pyroAlt: 'Blue and violet volume with a bright rim from the crystal explosion study.',
      petalSub: 'Houdini · Particles', petalText: 'Openings spread across a bust of David as the wind carries red petals away. I used the wind direction to make the transition from marble to petals easy to follow.',
      petalLink: 'Watch the shot', petalAlt: 'A white bust of David with red petals breaking away into the air.',
      elsewhere: 'Photography', contact: 'Contact', qualification: 'SCAD · BFA expected June 2027'
    },
    zh: {
      about: '关于我', languages: '页面语言', role: '特效艺术家 / 技术美术',
      bio: '我在萨凡纳艺术与设计学院（SCAD）学习视觉特效与技术动画，主要做程序化天空、粒子和体积特效。拍照时，我喜欢观察快门打开到关闭的这段时间，运动会在画面里留下什么痕迹。做星轨时，我把这个问题带进了镜头。',
      reel: '观看特效作品集锦', resumes: '下载简历',
      skyType: '星轨', skyAlt: '星轨，10 秒渲染短片',
      experiment: '我在 Houdini 里调整星星的疏密，再到 Unreal 里控制星轨的生长。这个十秒镜头呈现一小时的虚拟曝光：天空的渐变保持静止，星光逐渐拉成弧线。',
      viewSky: '查看星轨作品', current: '在制项目', film: '视觉特效毕业短片', credit: '程序化制作负责人',
      time: '2026 年 9 月至今', capstone: '我和导演、特效团队一起梳理镜头需求。《Orbital Debris》里，我在 Blender 中用程序化轨道控制卫星和碎片的运动，再到 Houdini 里用侧光拉开地球体积云的明暗，最后用 Karma XPU 渲染。我也在为短片调整 VEX 夜空系统，并测试水晶爆炸的 Pyro 原型。',
      studies: '特效习作', pyroText: '我在缓存好的模拟上调整密度和自发光，让爆发的外缘更薄、更亮，同时保留原来的运动细节。',
      pyroLink: '阅读制作分解', pyroAlt: '水晶爆炸测试中带有明亮边缘的蓝紫色体积云。',
      petalSub: 'Houdini · 粒子', petalText: '《大卫》半身像的表面逐渐出现缺口，红色花瓣随风散开。我用风向引导视线，让雕像化成花瓣的过程清晰可见。',
      petalLink: '观看镜头', petalAlt: '白色大卫半身像的表面剥落成红色花瓣，向空中散去。',
      elsewhere: '摄影作品', contact: '联系我', qualification: 'SCAD 艺术学士在读 · 预计 2027 年 6 月毕业'
    }
  };

  function render(language = 'en') {
    const zh = language === 'zh';
    const t = zh ? copy.zh : copy.en;
    const current = active => active ? ' aria-current="page"' : '';
    return `
      <article class="profile" lang="${zh ? 'zh-Hans' : 'en'}">
        <div class="profile-top"><span>${t.about}</span><nav aria-label="${t.languages}"><a href="/about/" lang="en" hreflang="en"${current(!zh)}>English</a><a href="/about/zh/" lang="zh-Hans" hreflang="zh-Hans"${current(zh)}>中文</a></nav></div>
        <div class="profile-hero">
          <header class="profile-id">
            <h1>Tao Luo<span class="profile-period" aria-hidden="true">.</span></h1>
            <p class="profile-role">${t.role}</p>
            <p class="profile-bio">${t.bio}</p>
            <a class="profile-reel" href="/demo/vfx/"><span aria-hidden="true">▶</span>${t.reel}</a>
            <div class="profile-downloads"><span>${t.resumes}</span><a href="/assets/resumes/Tao_Luo_Resume_EN.pdf" download lang="en">English PDF</a><a href="/assets/resumes/Tao_Luo_Resume_ZH.pdf" download lang="zh-Hans">中文 PDF</a></div>
          </header>
          <figure class="profile-study">
            <video class="profile-film" width="1920" height="1080" controls playsinline preload="metadata" poster="/assets/images/vfx/star-trails.webp" aria-label="${t.skyAlt}" src="/assets/videos/vfx/star-trails.mp4"><a href="/vfx/star-trails/">${t.viewSky}</a></video>
            <figcaption><div class="profile-figuretitle"><a href="/vfx/star-trails/" aria-label="${t.viewSky}">AsterLoom</a><span>${t.skyType}</span></div><p>${t.experiment}</p></figcaption>
          </figure>
        </div>
        <section class="profile-production"><div><h2>${t.current}</h2><figure class="profile-orbit"><a href="/vfx/orbital-debris/"><img src="/assets/images/vfx/orbital-debris.webp" width="1920" height="804" alt="${zh ? '卫星和碎片飞过地球弧面上方的体积云层' : 'Satellites and debris above the sunlit clouds along Earth’s curved horizon'}" loading="lazy"><span>${zh ? '观看 Orbital Debris' : 'Watch Orbital Debris'}</span></a></figure></div><div><h3>${t.film}</h3><p class="profile-credit"><strong>${t.credit}</strong><span>${t.time}</span></p><p>${t.capstone}</p></div></section>
        <section class="profile-work"><h2>${t.studies}</h2><div class="profile-grid">
          <article><a class="profile-image-link" href="/blog/magic-crystal-overload/post-002/" aria-label="${t.pyroLink}"><img src="/assets/images/blog/magic-crystal-overload/supernova-background-color/supernova-refined.jpg" width="960" height="540" alt="${t.pyroAlt}" loading="lazy"></a><p class="profile-medium">Houdini · Pyro</p><h3>Magic Crystal Overload</h3><p>${t.pyroText}</p><a class="profile-link" href="/blog/magic-crystal-overload/post-002/">${t.pyroLink}</a></article>
          <article><a class="profile-image-link" href="/vfx/petal-dissolve/" aria-label="${t.petalLink}"><img src="/assets/images/vfx/petal-dissolve-david-extra-spin.webp" width="960" height="540" alt="${t.petalAlt}" loading="lazy"></a><p class="profile-medium">${t.petalSub}</p><h3>Petal Dissolve</h3><p>${t.petalText}</p><a class="profile-link" href="/vfx/petal-dissolve/">${t.petalLink}</a></article>
        </div></section>
        <section class="profile-contact"><div><h2>${t.contact}</h2><p>${t.qualification}</p></div><address><a href="mailto:taoluo20.p@gmail.com">taoluo20.p@gmail.com</a><a href="tel:+19126925610">+1 (912) 692-5610</a></address><a class="profile-link" href="/photography/">${t.elsewhere}</a></section>
      </article>`;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { render };
  else window.AboutProfile = { render };
})();
