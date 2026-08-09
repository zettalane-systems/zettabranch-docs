// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

// Docs are served under zettabranch.ai/docs (the landing page stays at /).
// https://astro.build/config
export default defineConfig({
	site: 'https://zettabranch.ai',
	base: '/docs',
	integrations: [
		starlight({
			title: 'Zettabranch Docs',
			social: [
				{ icon: 'external', label: 'zettabranch.ai', href: 'https://zettabranch.ai' },
			],
			sidebar: [
				{
					label: 'Start Here',
					items: [
						{ label: 'Overview', slug: 'overview' },
						{ label: 'Getting Started', slug: 'getting-started' },
					],
				},
				{
					label: 'Reference',
					items: [
						{ label: 'zettab CLI', slug: 'cli' },
					],
				},
			],
		}),
	],
});
