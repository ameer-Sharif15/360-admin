/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (config, { isServer }) => {
    if (isServer) {
      config.externals = [
        ...(Array.isArray(config.externals) ? config.externals : [config.externals].filter(Boolean)),
        'ws',
        'bufferutil',
        'utf-8-validate',
        '@imgly/background-removal',
        'onnxruntime-web',
      ];
    } else {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        ws: false,
        fs: false,
        path: false,
        crypto: false,
      };

      // onnxruntime-web emits already-minified ESM bundles (ort.*.min.mjs) that use `import.meta`.
      // Mark them as already minimized so Next.js 14's Terser/SWC asset pass does not re-parse them as scripts.
      config.plugins.push({
        apply(compiler) {
          compiler.hooks.compilation.tap('SkipOrtMinificationPlugin', (compilation) => {
            const { Compilation } = compiler.webpack;
            compilation.hooks.processAssets.tap(
              {
                name: 'SkipOrtMinificationPlugin',
                stage: Compilation.PROCESS_ASSETS_STAGE_OPTIMIZE_COMPATIBILITY,
              },
              (assets) => {
                for (const name of Object.keys(assets)) {
                  if (/ort\..*\.mjs(\?.*)?$/i.test(name)) {
                    compilation.updateAsset(name, (src) => src, { minimized: true });
                  }
                }
              }
            );
          });
        },
      });
    }
    return config;
  },
};

module.exports = nextConfig;
