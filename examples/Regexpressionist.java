// java examples/Regexpressionist.java drawings/cat.txt   (Java 20 or later, from the repo folder)
import java.nio.file.*;
import java.util.regex.*;

class Regexpressionist {
    public static void main(String[] files) throws Exception {
        Pattern regex = Pattern.compile(Files.readString(Path.of("regex.txt")), Pattern.DOTALL);
        for (String file : files) {
            Matcher m = regex.matcher(Files.readString(Path.of(file)).stripTrailing());
            String answer = "no match";
            if (m.find()) for (String name : regex.namedGroups().keySet()) if (m.group(name) != null) answer = name;
            System.out.println(file + " " + answer);
        }
    }
}
