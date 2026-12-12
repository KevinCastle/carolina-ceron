// Páginas propias del panel de Caro: el planificador de jardines.
import { definePanel } from 'atril-cms/admin'

export default definePanel({
  nav: [{ title: 'Trabajo', links: [{ label: 'Jardines', to: '/jardines' }] }],
  routes: [
    { path: '/jardines', name: 'jardines', component: () => import('./jardines/JardinesView.vue') },
    { path: '/jardines/catalogo', name: 'jardin-catalogo', component: () => import('./jardines/JardinCatalogoView.vue') },
    { path: '/jardines/:id', name: 'jardin', component: () => import('./jardines/JardinView.vue') },
  ],
})
