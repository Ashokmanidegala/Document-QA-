
import os
import json

import boto3
import faiss
import numpy as np


AWS_REGION = os.getenv("AWS_REGION", "ap-south-1")

EMBEDDING_MODEL_ID = os.getenv(
    "BEDROCK_EMBEDDING_MODEL",
    "amazon.titan-embed-text-v2:0",
)

bedrock_runtime = boto3.client(
    "bedrock-runtime",
    region_name=AWS_REGION,
)


def generate_embedding(text):
    response = bedrock_runtime.invoke_model(
        modelId=EMBEDDING_MODEL_ID,
        body=json.dumps({
            "inputText": text,
            "dimensions": 1024,
            "normalize": True,
        }),
        contentType="application/json",
        accept="application/json",
    )

    result = json.loads(
        response["body"].read()
    )

    return np.array(
        result["embedding"],
        dtype="float32",
    )


class VectorStore:
    def __init__(self):
        self.index = faiss.IndexFlatIP(1024)
        self.documents = []

    def add_documents(self, documents):
        vectors = []

        for document in documents:
            vector = generate_embedding(
                document["text"]
            )

            vectors.append(vector)

        vectors = np.array(
            vectors,
            dtype="float32",
        )

        self.index.add(vectors)

        self.documents.extend(documents)

    def search(self, question, top_k=4):
        if self.index.ntotal == 0:
            return []

        query_vector = generate_embedding(question)

        query_vector = np.array(
            [query_vector],
            dtype="float32",
        )

        scores, indices = self.index.search(
            query_vector,
            min(top_k, self.index.ntotal),
        )

        results = []

        for score, index in zip(
            scores[0],
            indices[0],
        ):
            if index == -1:
                continue

            document = self.documents[index].copy()

            document["score"] = float(score)

            results.append(document)

        return results
