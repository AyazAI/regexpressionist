# perl examples/perl.pl drawings/cat.txt
use strict; use warnings; use FindBin;
local $/;
open my $f, '<', "$FindBin::Bin/../regex.txt" or die $!;
my $source = <$f>;
my $regex = qr/$source/s;
for my $file (@ARGV) {
    open my $d, '<', $file or die $!;
    (my $drawing = <$d>) =~ s/\s+\z//;
    print "$file ", ($drawing =~ $regex ? (keys %+)[0] : 'no match'), "\n";
}
