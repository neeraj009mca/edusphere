import java.nio.file.*;
import javax.tools.*;
import com.sun.source.util.JavacTask;
public class ParseJava {
 public static void main(String[] args)throws Exception{var compiler=ToolProvider.getSystemJavaCompiler();var diagnostics=new DiagnosticCollector<JavaFileObject>();try(var files=compiler.getStandardFileManager(diagnostics,null,null);var paths=Files.walk(Path.of(args[0]))){var sources=paths.filter(p->p.toString().endsWith(".java")).toList();var task=(JavacTask)compiler.getTask(null,files,diagnostics,java.util.List.of("-proc:none"),null,files.getJavaFileObjectsFromPaths(sources));for(var unit:task.parse()){}for(var d:diagnostics.getDiagnostics()){System.err.println(d);if(d.getKind()==Diagnostic.Kind.ERROR)throw new AssertionError("Java parse failed");}System.out.println("Java syntax parsed: "+sources.size()+" files (not dependency/type checked)");}}
}
