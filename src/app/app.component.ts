import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PDFDocument } from 'pdf-lib';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ChangeDetectorRef } from '@angular/core';
@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  title = 'pdf-view';

  mergedPdfBytes: Uint8Array | null = null;
  pdfUrl!: SafeResourceUrl;
  currentChunk = 0;

  allData: string[] = [];

chunkQueue: any[] = [];
isProcessing = false;


  constructor(private sanitizer: DomSanitizer, private cdr: ChangeDetectorRef) { }



// start() {
//   this.mergedPdfBytes = null;
//   this.currentChunk = 0;

//   console.time('TOTAL_TIME');

//   const eventSource = new EventSource('http://localhost:3000/stream');

//   eventSource.onmessage = async (event) => {
//     const json = JSON.parse(event.data);

//     this.currentChunk = json.chunkNumber;

//     console.time(`Chunk_${this.currentChunk}`);

//     // ✅ SAME logic as before
//     await this.processChunk(json.data);

//     console.timeEnd(`Chunk_${this.currentChunk}`);
//   };

//   eventSource.addEventListener('done', () => {
//     console.timeEnd('TOTAL_TIME');
//     eventSource.close();
//     console.log('Streaming completed');
//   });

//   eventSource.onerror = (err) => {
//     console.error('SSE error', err);
//     eventSource.close();
//   };
// }


start() {
  this.mergedPdfBytes = null;
  this.currentChunk = 0;

  console.time('TOTAL_TIME');

  const eventSource = new EventSource('http://localhost:3000/stream');

  eventSource.onmessage = (event) => {
    const json = JSON.parse(event.data);

    // ✅ push into queue instead of processing immediately
    this.chunkQueue.push(json);

    this.processQueue(); // trigger processing
  };

  eventSource.addEventListener('done', () => {
    console.timeEnd('TOTAL_TIME');
    eventSource.close();
    console.log('Streaming completed');
  });

  eventSource.onerror = (err) => {
    console.error('SSE error', err);
    eventSource.close();
  };
}


async processQueue() {
  if (this.isProcessing || this.chunkQueue.length === 0) return;

  this.isProcessing = true;

  const chunk = this.chunkQueue.shift();
  this.currentChunk = chunk.chunkNumber;

  console.time(`Chunk_${this.currentChunk}`);

  await this.processChunk(chunk.data);

  console.timeEnd(`Chunk_${this.currentChunk}`);

  // ✅ allow UI to repaint
  await this.delay(500);

  this.isProcessing = false;

  // process next chunk
  this.processQueue();
}



async generatePdfFromAllData() {
  const pdfDoc = await PDFDocument.create();

  let page = pdfDoc.addPage();
  let y = 750;

  this.allData.forEach((text) => {
    if (y < 50) {
      page = pdfDoc.addPage();
      y = 750;
    }

    page.drawText(text, { x: 50, y });
    y -= 20;
  });

  const pdfBytes = await pdfDoc.save();

  this.mergedPdfBytes = pdfBytes;

  this.updatePreview();
}

async generateFinalPdf() {
  const pdfDoc = await PDFDocument.create();

  let page = pdfDoc.addPage();
  let y = 750;

  this.allData.forEach((text) => {
    if (y < 50) {
      page = pdfDoc.addPage();
      y = 750;
    }

    page.drawText(text, { x: 50, y });
    y -= 20;
  });

  const pdfBytes = await pdfDoc.save();

  this.mergedPdfBytes = pdfBytes;

  this.updatePreview();
}




 async processChunk(data: string[]) {
  const newPdf = await PDFDocument.create();

  let page = newPdf.addPage();
  let y = 750; // start near top

  data.forEach((text) => {
    // if page full → create new page
    if (y < 50) {
      page = newPdf.addPage();
      y = 750;
    }

    page.drawText(text, { x: 50, y });
    y -= 20; // move down
  });

  const newPdfBytes = await newPdf.save();

  if (!this.mergedPdfBytes) {
    this.mergedPdfBytes = newPdfBytes;
  } else {
    const merged = await PDFDocument.create();

    const existing = await PDFDocument.load(this.mergedPdfBytes);
    const newDoc = await PDFDocument.load(newPdfBytes);

    const pages1 = await merged.copyPages(existing, existing.getPageIndices());
    const pages2 = await merged.copyPages(newDoc, newDoc.getPageIndices());

    pages1.forEach(p => merged.addPage(p));
    pages2.forEach(p => merged.addPage(p));

    this.mergedPdfBytes = await merged.save();
  }

  this.updatePreview();
}

  // updatePreview() {
  //   const bytes = this.mergedPdfBytes!;

  //   // ✅ create a clean copy (fixes typing issue)
  //   const safeBytes = new Uint8Array(bytes);

  //   const blob = new Blob([safeBytes], { type: 'application/pdf' });
  //   const url = URL.createObjectURL(blob);

  //   this.pdfUrl = this.sanitizer.bypassSecurityTrustResourceUrl(url);
  // }



  updatePreview() {
  const bytes = this.mergedPdfBytes!;

  const safeBytes = new Uint8Array(bytes);
  const blob = new Blob([safeBytes], { type: 'application/pdf' });

  // 🔥 VERY IMPORTANT: revoke old URL
  if (this.pdfUrl) {
    URL.revokeObjectURL(this.pdfUrl as any);
  }

  const url = URL.createObjectURL(blob);

  // 🔥 force reload by resetting first
  this.pdfUrl = '';
  setTimeout(() => {
    this.pdfUrl = this.sanitizer.bypassSecurityTrustResourceUrl(url);
    this.cdr.detectChanges();
  }, 100);
}

  delay(ms: number) {
    return new Promise(res => setTimeout(res, ms));
  }

}
