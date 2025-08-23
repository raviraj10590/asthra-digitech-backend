const Invoice = require('../models/Invoice');
const PDFDocument = require('pdfkit');
const { validationResult } = require('express-validator');

// Generate invoice number
const generateInvoiceNumber = async () => {
  const count = await Invoice.countDocuments();
  const year = new Date().getFullYear();
  return `INV-${year}-${(count + 1).toString().padStart(4, '0')}`;
};

// Get all invoices
exports.getInvoices = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    
    let query = { userId: req.user.id };
    if (status && status !== 'all') {
      query.status = status;
    }
    
    const invoices = await Invoice.find(query)
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);
    
    const total = await Invoice.countDocuments(query);
    
    res.status(200).json({
      success: true,
      data: invoices,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get single invoice
exports.getInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.findOne({
      _id: req.params.id,
      userId: req.user.id
    });
    
    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found'
      });
    }
    
    res.status(200).json({
      success: true,
      data: invoice
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Create new invoice
exports.createInvoice = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }
    
    const invoiceData = {
      ...req.body,
      userId: req.user.id,
      invoiceNumber: await generateInvoiceNumber()
    };
    
    const invoice = await Invoice.create(invoiceData);
    
    res.status(201).json({
      success: true,
      data: invoice
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Update invoice
exports.updateInvoice = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }
    
    let invoice = await Invoice.findOne({
      _id: req.params.id,
      userId: req.user.id
    });
    
    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found'
      });
    }
    
    invoice = await Invoice.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    
    res.status(200).json({
      success: true,
      data: invoice
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Delete invoice
exports.deleteInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.findOne({
      _id: req.params.id,
      userId: req.user.id
    });
    
    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found'
      });
    }
    
    await Invoice.findByIdAndDelete(req.params.id);
    
    res.status(200).json({
      success: true,
      message: 'Invoice deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Download invoice as PDF
exports.downloadInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.findOne({
      _id: req.params.id,
      userId: req.user.id
    });
    
    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found'
      });
    }
    
    // Create PDF document
    const doc = new PDFDocument();
    const filename = `invoice-${invoice.invoiceNumber}.pdf`;
    
    res.setHeader('Content-disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-type', 'application/pdf');
    
    doc.pipe(res);
    
    // Add content to PDF
    doc.fontSize(20).text('INVOICE', 100, 100);
    doc.fontSize(12).text(`Invoice Number: ${invoice.invoiceNumber}`, 100, 130);
    doc.text(`Issue Date: ${invoice.issuedDate.toDateString()}`, 100, 150);
    doc.text(`Due Date: ${invoice.dueDate.toDateString()}`, 100, 170);
    doc.text(`Status: ${invoice.status.toUpperCase()}`, 100, 190);
    
    doc.text(`Client: ${invoice.clientName}`, 100, 220);
    doc.text(`Email: ${invoice.clientEmail}`, 100, 240);
    
    // Add table header
    doc.text('Description', 100, 280);
    doc.text('Qty', 300, 280);
    doc.text('Unit Price', 350, 280);
    doc.text('Total', 450, 280);
    
    // Add items
    let y = 300;
    invoice.items.forEach(item => {
      doc.text(item.description, 100, y);
      doc.text(item.quantity.toString(), 300, y);
      doc.text(`$${item.unitPrice.toFixed(2)}`, 350, y);
      doc.text(`$${item.total.toFixed(2)}`, 450, y);
      y += 20;
    });
    
    // Add totals
    y += 20;
    doc.text(`Subtotal: $${invoice.subtotal.toFixed(2)}`, 350, y);
    y += 20;
    doc.text(`Tax: $${invoice.tax.toFixed(2)}`, 350, y);
    y += 20;
    doc.text(`Total: $${invoice.total.toFixed(2)}`, 350, y);
    
    // Add notes if available
    if (invoice.notes) {
      y += 40;
      doc.text('Notes:', 100, y);
      y += 20;
      doc.text(invoice.notes, 100, y, { width: 400 });
    }
    
    doc.end();
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Export invoices
exports.exportInvoices = async (req, res) => {
  try {
    const { format = 'csv' } = req.query;
    const { status } = req.query;
    
    let query = { userId: req.user.id };
    if (status && status !== 'all') {
      query.status = status;
    }
    
    const invoices = await Invoice.find(query).sort({ createdAt: -1 });
    
    if (format === 'csv') {
      // Set headers
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=invoices.csv');
      
      // Create CSV content
      let csv = 'Invoice Number,Client Name,Client Email,Amount,Status,Issue Date,Due Date\n';
      
      invoices.forEach(invoice => {
        csv += `"${invoice.invoiceNumber}","${invoice.clientName}","${invoice.clientEmail}",${invoice.amount},"${invoice.status}","${invoice.issuedDate.toISOString().split('T')[0]}","${invoice.dueDate.toISOString().split('T')[0]}"\n`;
      });
      
      res.send(csv);
    } else {
      res.status(400).json({
        success: false,
        message: 'Unsupported export format'
      });
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};