/**
 * API Route: Document Intelligence & Extraction
 * Process documents, extract data, and classify content
 */

import {
  processDocument,
  classifyDocument,
  extractStructuredData,
  extractEntities,
  generateDocumentSummary,
  searchDocuments,
  detectAnomalies,
  getExtractedDocument,
  getContractDocuments,
} from "../../../lib/document-intelligence.js";

export async function POST(request) {
  try {
    const body = await request.json();
    const { action } = body;

    if (action === "process") {
      // Full document processing pipeline
      const { contractId, fileName, documentText, uploadedBy, providedType } = body;

      const result = await processDocument({
        contractId,
        fileName,
        documentText,
        providedType,
        uploadedBy,
      });

      return Response.json(result);
    } else if (action === "classify") {
      // Classify document type
      const { documentText, providedType } = body;
      const result = await classifyDocument(documentText, providedType);
      return Response.json(result);
    } else if (action === "extract") {
      // Extract structured data
      const { documentText, documentType, customFields } = body;
      const result = await extractStructuredData({
        documentText,
        documentType,
        customFields,
      });
      return Response.json(result);
    } else if (action === "entities") {
      // Extract entities
      const { documentText, documentType } = body;
      const result = await extractEntities({
        documentText,
        documentType,
      });
      return Response.json(result);
    } else if (action === "summary") {
      // Generate summary
      const { documentText, documentType, length } = body;
      const result = await generateDocumentSummary({
        documentText,
        documentType,
        length,
      });
      return Response.json({ summary: result });
    } else if (action === "anomalies") {
      // Detect anomalies
      const { documentText, documentType } = body;
      const result = await detectAnomalies({
        documentText,
        documentType,
      });
      return Response.json(result);
    }

    return Response.json(
      { error: "Unknown action" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Document intelligence error:", error);
    return Response.json(
      { error: "Document processing failed", details: error.message },
      { status: 500 }
    );
  }
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action");

    if (action === "search") {
      // Search documents
      const keyword = searchParams.get("keyword");
      const documentType = searchParams.get("documentType");

      if (!keyword) {
        return Response.json(
          { error: "Keyword required" },
          { status: 400 }
        );
      }

      const results = await searchDocuments(keyword, documentType);
      return Response.json(results);
    } else if (action === "document") {
      // Get extracted document
      const documentId = searchParams.get("documentId");

      if (!documentId) {
        return Response.json(
          { error: "Document ID required" },
          { status: 400 }
        );
      }

      const document = await getExtractedDocument(documentId);
      return Response.json(document);
    } else if (action === "contract_documents") {
      // Get documents for contract
      const contractId = searchParams.get("contractId");

      if (!contractId) {
        return Response.json(
          { error: "Contract ID required" },
          { status: 400 }
        );
      }

      const documents = await getContractDocuments(contractId);
      return Response.json(documents);
    }

    return Response.json(
      { error: "Unknown action" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Document retrieval error:", error);
    return Response.json(
      { error: "Failed to retrieve documents" },
      { status: 500 }
    );
  }
}
