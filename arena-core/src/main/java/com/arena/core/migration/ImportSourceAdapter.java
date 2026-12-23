package com.arena.core.migration;
import java.util.*;
/** Source adapters discover values only; all business writes use the shared admission pipeline. */
public interface ImportSourceAdapter    {
  String supportedType();
  SourceTable read(byte[] bytes,Options options);
  record Options(String sheet,int headerRow,String delimiter,String encoding)   {
  }
  record SourceTable(List<String> sheets,List<String> columns,List<Map<String,String>> rows)   {
  }
  static List<String> headers(List<String> raw)   {
    var seen=new HashMap<String,Integer>();
    var result=new ArrayList<String>();
    for(int i=0;i<raw.size();i++)   {
      String value=raw.get(i).strip();
      if(value.isEmpty())value="Column "+(i+1);
      int count=seen.merge(value,1,Integer::sum);
      result.add(value+(count>1?" #"+count:""));
    }
    return result;
  }
  static SourceTable table(List<String> sheets,List<List<String>> records,int headerRow)   {
    if(headerRow<1||headerRow>50||records.size()<headerRow)throw new IllegalArgumentException("Choose an existing header row between 1 and 50.");
    var columns=headers(records.get(headerRow-1));
    if(columns.isEmpty()||columns.size()>80)throw new IllegalArgumentException("A source must contain 1–80 columns.");
    var rows=new ArrayList<Map<String,String>>();
    for(int i=headerRow;i<records.size();i++)   {
      var values=records.get(i);
      if(values.stream().allMatch(String::isBlank))continue;
      if(rows.size()>=10000)throw new IllegalArgumentException("Import at most 10,000 records per job.");
      if(values.size()>columns.size())throw new IllegalArgumentException("A source row has more values than its header.");
      var row=new LinkedHashMap<String,String>();
      for(int c=0;c<columns.size();c++)   {
        String value=c<values.size()?values.get(c):"";
        if(value.length()>4000)throw new IllegalArgumentException("Source cells must not exceed 4,000 characters.");
        row.put(columns.get(c),value);
      }
      rows.add(row);
    }
    return new SourceTable(sheets,columns,rows);
  }
}
