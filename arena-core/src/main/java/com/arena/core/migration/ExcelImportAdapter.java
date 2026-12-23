package com.arena.core.migration;
import java.util.*;
import java.io.*;
import java.util.zip.*;
import org.apache.poi.ss.usermodel.*;
@org.springframework.stereotype.Component public class ExcelImportAdapter implements ImportSourceAdapter    {
  public String supportedType()   {
    return "EXCEL";
  }
  public SourceTable read(byte[] bytes,Options options)   {
    try   {
      if(bytes.length>1&&bytes[0]=='P'&&bytes[1]=='K')inspectArchive(bytes);
      if(bytes.length>3&&(bytes[0]&255)==0xD0&&(bytes[1]&255)==0xCF)  {
        try(var ole=new org.apache.poi.poifs.filesystem.POIFSFileSystem(new ByteArrayInputStream(bytes)))  {
          inspectOle(ole.getRoot());
        }
      }
      try(var workbook=WorkbookFactory.create(new ByteArrayInputStream(bytes)))   {
        var sheets=new ArrayList<String>();
        for(int i=0;i<workbook.getNumberOfSheets();i++)sheets.add(workbook.getSheetName(i));
        if(sheets.isEmpty()||sheets.size()>50)throw new IllegalArgumentException("Choose a workbook with 1–50 worksheets.");
        var sheet=options.sheet()==null||options.sheet().isBlank()?workbook.getSheetAt(0):workbook.getSheet(options.sheet());
        if(options.sheet()==null||options.sheet().isBlank()) {
          for(var candidate:workbook) {
            if(candidate.getPhysicalNumberOfRows()>1) {
              sheet=candidate;
              sheets.remove(sheet.getSheetName());
              sheets.add(0,sheet.getSheetName());
              break;
            }
          }
        }
        if(sheet==null)throw new IllegalArgumentException("The selected worksheet does not exist.");
        if(sheet.getLastRowNum()>10050)throw new IllegalArgumentException("Import at most 10,000 records per worksheet.");
        var formatter=new DataFormatter(Locale.ROOT);
        var records=new ArrayList<List<String>>();
        for(int r=0;r<=sheet.getLastRowNum();r++)   {
          var row=sheet.getRow(r);
          var cells=new ArrayList<String>();
          if(row!=null)   {
            if(row.getLastCellNum()>80)throw new IllegalArgumentException("Import at most 80 columns.");
            for(int c=0;c<row.getLastCellNum();c++)   {
              var cell=row.getCell(c);
              if(cell!=null&&cell.getCellType()==CellType.FORMULA)throw new IllegalArgumentException("Formula cells are not imported. Export values before uploading.");
              String value=cell==null?"":cell.getCellType()==CellType.NUMERIC&&DateUtil.isCellDateFormatted(cell)?cell.getLocalDateTimeCellValue().toLocalDate().toString():formatter.formatCellValue(cell);
              cells.add(value);
            }
          }
          records.add(cells);
        }
        return ImportSourceAdapter.table(sheets,records,options.headerRow());
      }
    }
    catch(IllegalArgumentException e)   {
      throw e;
    }
    catch(Exception e)   {
      throw new IllegalArgumentException("The Excel workbook is malformed, encrypted or unsupported.");
    }
  }
  private void inspectOle(org.apache.poi.poifs.filesystem.DirectoryEntry directory)  {
    for(var entry:directory)  {
      String name=entry.getName().toLowerCase(Locale.ROOT);
      if(name.contains("vba")||name.contains("macro"))throw new IllegalArgumentException("Macro-enabled workbooks are not supported. Export values to a clean workbook.");
      if(entry instanceof org.apache.poi.poifs.filesystem.DirectoryEntry child)inspectOle(child);
    }
  }
  private void inspectArchive(byte[] bytes)throws IOException   {
    try(var zip=new ZipInputStream(new ByteArrayInputStream(bytes)))   {
      var names=new HashSet<String>();
      long total=0;
      int count=0;
      byte[] buffer=new byte[8192];
      for(ZipEntry entry;(entry=zip.getNextEntry())!=null;)   {
        String name=entry.getName();
        if(!names.add(name)||++count>512||name.toLowerCase(Locale.ROOT).contains("vbaproject")||name.contains("../"))throw new IllegalArgumentException("Duplicate, unsafe or macro-enabled workbook content.");
        long part=0;
        for(int n;(n=zip.read(buffer))!=-1;)   {
          part+=n;
          total+=n;
          if(part>8*1024*1024||total>24*1024*1024)throw new IllegalArgumentException("Workbook archive exceeds safe extraction limits.");
        }
      }
    }
  }
}
