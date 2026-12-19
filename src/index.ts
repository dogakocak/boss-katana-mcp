#!/usr/bin/env node
import { selectAdapters } from './backend.js';
import { startServer } from './core/adapter.js';

await startServer(selectAdapters());
