import 'dotenv/config';

import { Worker } from 'bullmq';
import { GoogleGenerativeAIEmbeddings } from '@langchain/google-genai';
import { QdrantVectorStore } from '@langchain/qdrant';
import { PDFLoader } from '@langchain/community/document_loaders/fs/pdf';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';


const worker = new Worker(
    'file-upload-queue',
    async (job) => {
        console.log(' Job received:', job.data);
        const data = typeof job.data === 'string' ? JSON.parse(job.data) : job.data;

        try {
            if (!data || !data.path) {
                throw new Error('Invalid job data: missing path');
            }

            // 1. Load PDF
            console.log(' Loading PDF from:', data.path);
            const loader = new PDFLoader(data.path);
            const rawDocs = await loader.load();
            console.log(` Loaded PDF with ${rawDocs.length} document(s)`);

            // 2. Split into chunks
            console.log(' Splitting documents into chunks...');
            const splitter = new RecursiveCharacterTextSplitter({
                chunkSize: 1000,
                chunkOverlap: 200,
            });
            const docs = await splitter.splitDocuments(rawDocs);
            console.log(`Split into ${docs.length} chunks`);

            // 3. Create Gemini embeddings
            const embeddings = new GoogleGenerativeAIEmbeddings({
                model: 'text-embedding-004',
                apiKey: process.env.GOOGLE_API_KEY,
            });

            // 4. Connect to Qdrant
            const vectorStore = await QdrantVectorStore.fromExistingCollection(
                embeddings,
                {
                    url: process.env.QDRANT_URL || 'http://localhost:6333',
                    collectionName: data.collectionName || 'gemini-langchain-collection',
                }
            );
            console.log('Connected to Qdrant');

            // 5. Add documents
            console.log(`Adding ${docs.length} chunks to Qdrant...`);
            await vectorStore.addDocuments(docs);
        } catch (error) {
            console.error(' Error in worker job:', error);
        }
    },
    {
        concurrency: 1,
        connection: {
            host: process.env.REDIS_HOST || 'localhost',
            port: process.env.REDIS_PORT || 6379,
            enableReadyCheck: false
        },
    }
);
