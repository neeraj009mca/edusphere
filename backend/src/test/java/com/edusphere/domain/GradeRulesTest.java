package com.edusphere.domain;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class GradeRulesTest {
 @Test void canonicalSortsAndTrims(){assertEquals("0:F,75:B,90:A",GradeRules.canonical("90:A, 0:F,75:B"));}
 @Test void exactThresholds(){String b="0:F,50:C,75:B,90:A,100:A+";assertEquals("F",GradeRules.grade(b,1,3));assertEquals("C",GradeRules.grade(b,2,3));assertEquals("B",GradeRules.grade(b,899,1000));assertEquals("A",GradeRules.grade(b,9,10));assertEquals("A+",GradeRules.grade(b,100000,100000));assertEquals("F",GradeRules.grade(b,0,100));}
 @Test void rejectsMalformedBands(){for(String b:new String[]{"","10:A","0:F,0:E","0:F,100:F","0:F,101:A","0:F,50.5:A","0:F,90:<script>","0:F,","0:F,01:A"})assertThrows(IllegalArgumentException.class,()->GradeRules.canonical(b));}
 @Test void rejectsInvalidMarks(){assertThrows(IllegalArgumentException.class,()->GradeRules.grade("0:F",2,1));assertThrows(IllegalArgumentException.class,()->GradeRules.grade("0:F",0,0));}
}
