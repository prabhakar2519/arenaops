package com.arena.core.migration;
import java.util.*;
import java.nio.*;
import java.nio.charset.*;
@org.springframework.stereotype.Component public class CsvImportAdapter implements ImportSourceAdapter    {
  public String supportedType()   {
    return "CSV";
  }
  public SourceTable read(byte[] bytes,Options options)   {
    try   {
      String encoding=options.encoding()==null||options.encoding().isBlank()?"UTF-8":options.encoding();
      int offset=0;
      if(bytes.length>=3&&bytes[0]==(byte)0xef&&bytes[1]==(byte)0xbb&&bytes[2]==(byte)0xbf)offset=3;
      if(bytes.length>=2&&bytes[0]==(byte)0xff&&bytes[1]==(byte)0xfe)   {
        encoding="UTF-16LE";
        offset=2;
      }
      if(bytes.length>=2&&bytes[0]==(byte)0xfe&&bytes[1]==(byte)0xff)   {
        encoding="UTF-16BE";
        offset=2;
      }
      if(!Set.of("UTF-8","UTF-16LE","UTF-16BE","windows-1252").contains(encoding))throw new IllegalArgumentException("Choose UTF-8, UTF-16LE, UTF-16BE or windows-1252 encoding.");
      String text=Charset.forName(encoding).newDecoder().onMalformedInput(CodingErrorAction.REPORT).decode(ByteBuffer.wrap(bytes,offset,bytes.length-offset)).toString();
      char delimiter=options.delimiter()==null||options.delimiter().isEmpty()?detect(text):options.delimiter().equals("TAB")?'\t':options.delimiter().charAt(0);
      if(",;\t|".indexOf(delimiter)<0)throw new IllegalArgumentException("Choose comma, semicolon, tab or pipe delimiter.");
      return ImportSourceAdapter.table(List.of(),parse(text,delimiter),options.headerRow());
    }
    catch(CharacterCodingException e)   {
      throw new IllegalArgumentException("The file encoding is invalid. Choose the original encoding.");
    }
  }
  private char detect(String text)   {
    var counts=new int[4];
    boolean quote=false;
    for(int i=0;i<Math.min(text.length(),8000);i++)   {
      char c=text.charAt(i);
      if(c=='"')quote=!quote;
      if(!quote)   {
        if(c=='\n'||c=='\r')break;
        int p=",;\t|".indexOf(c);
        if(p>=0)counts[p]++;
      }
    }
    int best=0;
    for(int i=1;i<4;i++)if(counts[i]>counts[best])best=i;
    return ",;\t|".charAt(best);
  }
  static List<List<String>> parse(String text,char delimiter)   {
    var records=new ArrayList<List<String>>();
    var row=new ArrayList<String>();
    var cell=new StringBuilder();
    boolean quoted=false,closed=false;
    for(int i=0;i<text.length();i++)   {
      char c=text.charAt(i);
      if(c=='\0')throw new IllegalArgumentException("Binary data is not a CSV source.");
      if(quoted)   {
        if(c=='"')   {
          if(i+1<text.length()&&text.charAt(i+1)=='"')   {
            cell.append('"');
            i++;
          }
          else   {
            quoted=false;
            closed=true;
          }
        }
        else cell.append(c);
      }
      else if(c=='"'&&cell.isEmpty()&&!closed)quoted=true;
      else if(c==delimiter)   {
        row.add(cell.toString());
        cell.setLength(0);
        closed=false;
      }
      else if(c=='\r'||c=='\n')   {
        if(c=='\r'&&i+1<text.length()&&text.charAt(i+1)=='\n')i++;
        row.add(cell.toString());
        records.add(row);
        row=new ArrayList<>();
        cell.setLength(0);
        closed=false;
      }
      else   {
        if(closed&&!Character.isWhitespace(c))throw new IllegalArgumentException("Unexpected characters after a quoted CSV value.");
        cell.append(c);
      }
      if(cell.length()>4000||row.size()>80||records.size()>10050)throw new IllegalArgumentException("Source exceeds cell, column or record limits.");
    }
    if(quoted)throw new IllegalArgumentException("A quoted CSV value is not closed.");
    if(!cell.isEmpty()||!row.isEmpty())   {
      row.add(cell.toString());
      records.add(row);
    }
    return records;
  }
}
