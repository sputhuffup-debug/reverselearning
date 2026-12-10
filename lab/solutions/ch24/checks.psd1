# SPOILERS: Chapter 24 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect.
@{
    Checks = @(
        @{ Name = 'ex1 calibration 1013 42 24';      Program = 'ex1';    Input = @('1013 42 24'); Exit = 0; Expect = 'Station calibrated: barometer in hPa, hygrometer in units, thermometer in F.' }
        @{ Name = 'ex1 thermometer off by one';      Program = 'ex1';    Input = @('1013 42 25'); Exit = 1; Expect = 'Calibration failed.' }
        @{ Name = 'ex1 order matters';               Program = 'ex1';    Input = @('24 42 1013'); Exit = 1; Expect = 'Calibration failed.' }
        @{ Name = 'ex1 humidity out of range';       Program = 'ex1';    Input = @('1013 142 24'); Exit = 3; Expect = 'Sensor fault on channel 2: humidity out of range' }
        @{ Name = 'ex1 not three numbers';           Program = 'ex1';    Input = @('1013'); Exit = 2; Expect = 'Expected three numbers.' }
        @{ Name = 'ex1sym same answer';              Program = 'ex1sym'; Input = @('1013 42 24'); Exit = 0; Expect = 'Station calibrated:' }
        @{ Name = 'prizes 10 kites';                 Program = 'prizes'; Input = @('3', '10'); Exit = 0; Expect = 'Prize claimed: 10 x kite.' }
        @{ Name = 'prizes 8 plush is out of stock';  Program = 'prizes'; Input = @('1', '8');  Exit = 1; Expect = 'Out of stock.' }
        @{ Name = 'prizes 9 kites';                  Program = 'prizes'; Input = @('3', '9');  Exit = 1; Expect = "That isn't 1000 tickets." }
        @{ Name = 'prizes no such shelf';            Program = 'prizes'; Input = @('4', '1');  Exit = 2; Expect = 'No such shelf.' }
        @{ Name = 'lockers locker 4 C5839';          Program = 'lockers'; Input = @('4', 'C5839'); Exit = 0; Expect = 'Locker 4 open. Enjoy your parcel.' }
        @{ Name = 'lockers pin without the prefix';  Program = 'lockers'; Input = @('4', '5839');  Exit = 3; Expect = 'Temperature alarm on locker 4' }
        @{ Name = 'lockers locker 3 pin';            Program = 'lockers'; Input = @('4', 'C1957'); Exit = 1; Expect = 'Wrong code.' }
        @{ Name = 'lockers wrong locker';            Program = 'lockers'; Input = @('3', 'C1957'); Exit = 1; Expect = 'That is not your locker.' }
    )
}
