import {WebWorkerMLCEngineHandler} from './vendor/web-llm.min.mjs';
const handler=new WebWorkerMLCEngineHandler();
self.onmessage=m=>handler.onmessage(m);
