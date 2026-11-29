package com.edusphere.domain;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import javax.imageio.ImageIO;
/** Small, dependency-free paginated PDF renderer. Raster text supports installed fonts and shaping.
 * Reports are not PDF/UA or searchable; no external resources or executable PDF content. */
public final class ReportPdf {
 private ReportPdf(){}
 private static final int W=1190,H=1684,LEFT=90,RIGHT=1100,TOP=250,BOTTOM=1530;
 private static final Font BODY=new Font("SansSerif",Font.PLAIN,29),TITLE=new Font("SansSerif",Font.BOLD,48);
 private static void ascii(ByteArrayOutputStream o,String s){o.writeBytes(s.getBytes(StandardCharsets.US_ASCII));}
 private static void text(Graphics2D g,Font font,String s,int x,int y){if(font.canDisplayUpTo(s)!=-1)throw new IllegalArgumentException("Report font does not support record text");g.setFont(font);g.drawString(s,x,y);}
 private static String clean(String s){if(s==null||s.length()>2000)throw new IllegalArgumentException("Invalid report line");return s.replaceAll("[\\p{Cc}\\p{Cf}]"," ");}
 private static List<String> wrap(Graphics2D g,String s){var out=new ArrayList<String>();var fm=g.getFontMetrics(BODY);String remaining=clean(s);if(remaining.isEmpty())return List.of("");while(!remaining.isEmpty()){int end=0;while(end<remaining.length()){int next=remaining.offsetByCodePoints(end,1);if(fm.stringWidth(remaining.substring(0,next))>RIGHT-LEFT)break;end=next;}if(end==0)throw new IllegalArgumentException("Report text too wide");if(end<remaining.length()){int split=remaining.lastIndexOf(' ',end);if(split>0)end=split;}out.add(remaining.substring(0,end));remaining=remaining.substring(end).stripLeading();}return out;}
 public static byte[] render(String title,List<String> lines){if(lines==null||lines.size()>500||title==null||title.length()>80)throw new IllegalArgumentException("Report size limit");try{
  var pages=new ArrayList<byte[]>();var probe=new BufferedImage(1,1,BufferedImage.TYPE_INT_RGB);var pg=probe.createGraphics();var wrapped=new ArrayList<String>();try{for(String line:lines)wrapped.addAll(wrap(pg,line));}finally{pg.dispose();}if(wrapped.size()>1000)throw new IllegalArgumentException("Report size limit");
  int per=(BOTTOM-TOP)/48+1;int count=Math.max(1,(wrapped.size()+per-1)/per);
  for(int p=0;p<count;p++){var image=new BufferedImage(W,H,BufferedImage.TYPE_INT_RGB);var g=image.createGraphics();try{g.setColor(Color.WHITE);g.fillRect(0,0,W,H);g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING,RenderingHints.VALUE_TEXT_ANTIALIAS_ON);g.setColor(new Color(23,52,86));text(g,TITLE,"EduSphere",LEFT,90);text(g,new Font("SansSerif",Font.BOLD,38),clean(title),LEFT,165);g.setColor(new Color(40,131,132));g.fillRect(LEFT,192,RIGHT-LEFT,5);g.setColor(new Color(30,42,55));for(int i=p*per;i<Math.min(wrapped.size(),(p+1)*per);i++)text(g,BODY,wrapped.get(i),LEFT,TOP+(i-p*per)*48);g.setColor(new Color(100,110,120));text(g,BODY,"Confidential  |  Page "+(p+1)+" of "+count,LEFT,1610);}finally{g.dispose();}var jpeg=new ByteArrayOutputStream();if(!ImageIO.write(image,"jpeg",jpeg))throw new IOException("JPEG writer unavailable");pages.add(jpeg.toByteArray());}
  return pdf(pages);
 }catch(IOException e){throw new IllegalStateException("Report generation failed",e);}}
 private static byte[] pdf(List<byte[]> pages){var out=new ByteArrayOutputStream();var offsets=new ArrayList<Integer>();offsets.add(0);ascii(out,"%PDF-1.4\n");object(out,offsets,1,"<< /Type /Catalog /Pages 2 0 R >>");StringBuilder kids=new StringBuilder();for(int i=0;i<pages.size();i++)kids.append(3+3*i).append(" 0 R ");object(out,offsets,2,"<< /Type /Pages /Count "+pages.size()+" /Kids ["+kids+"] >>");for(int i=0;i<pages.size();i++){int page=3+3*i;object(out,offsets,page,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im "+(page+1)+" 0 R >> >> /Contents "+(page+2)+" 0 R >>");stream(out,offsets,page+1,"/Type /XObject /Subtype /Image /Width "+W+" /Height "+H+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode",pages.get(i));stream(out,offsets,page+2,"","q 595 0 0 842 0 0 cm /Im Do Q".getBytes(StandardCharsets.US_ASCII));}int xref=out.size();ascii(out,"xref\n0 "+offsets.size()+"\n0000000000 65535 f \n");for(int i=1;i<offsets.size();i++)ascii(out,String.format(java.util.Locale.ROOT,"%010d 00000 n \n",offsets.get(i)));ascii(out,"trailer\n<< /Size "+offsets.size()+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n");return out.toByteArray();}
 private static void start(ByteArrayOutputStream o,List<Integer> offsets,int n){if(n!=offsets.size())throw new IllegalStateException();offsets.add(o.size());ascii(o,n+" 0 obj\n");}
 private static void object(ByteArrayOutputStream o,List<Integer> offsets,int n,String content){start(o,offsets,n);ascii(o,content+"\nendobj\n");}
 private static void stream(ByteArrayOutputStream o,List<Integer> offsets,int n,String dict,byte[] data){start(o,offsets,n);ascii(o,"<< "+dict+" /Length "+data.length+" >>\nstream\n");o.writeBytes(data);ascii(o,"\nendstream\nendobj\n");}
}
