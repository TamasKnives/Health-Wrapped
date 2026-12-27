import { mount } from 'svelte';
import App from './App.svelte';

// Both the Pages site and the standalone build use this entry point.
const target = document.querySelector('main');
if (!target) throw new Error('Missing <main> element in index.html');

mount(App, { target });
