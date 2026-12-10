/* Chapter 24, Lab 24B: the parcel locker wall. Five lockers, three kinds, and one parcel.
 * Find the code for your locker with Ghidra and x64dbg, not here. */
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

struct TemperatureAlarm {
    int locker;
};

class Locker {
public:
    Locker(int number, const char *pin) : number_(number), pin_(pin) {}
    virtual ~Locker() {}
    virtual bool open(const std::string &code) const { return code == pin_; }
    int number() const { return number_; }

protected:
    int number_;
    std::string pin_;
};

class SmallLocker : public Locker {
public:
    SmallLocker(int number, const char *pin) : Locker(number, pin) {}
    bool open(const std::string &code) const override { return code.size() == 4 && Locker::open(code); }
};

class ColdLocker : public Locker {
public:
    ColdLocker(int number, const char *pin) : Locker(number, pin) {}
    bool open(const std::string &code) const override {
        if (code.empty() || code[0] != 'C') throw TemperatureAlarm{number_};
        return Locker::open(code.substr(1));
    }
};

class OversizeLocker : public Locker {
public:
    OversizeLocker(int number, const char *pin) : Locker(number, pin) {}
    bool open(const std::string &code) const override {
        return code == pin_ + "-" + std::to_string(number_ * 3);
    }
};

int main(void) {
    std::vector<Locker *> wall;
    wall.push_back(new SmallLocker(1, "2741"));
    wall.push_back(new OversizeLocker(2, "8806"));
    wall.push_back(new ColdLocker(3, "1957"));
    wall.push_back(new ColdLocker(4, "5839"));
    wall.push_back(new SmallLocker(5, "4410"));

    char line[64];
    int number = 0, result = 1;
    printf("Your parcel is in locker 4.\nLocker number: ");
    if (!fgets(line, sizeof line, stdin) || sscanf(line, "%d", &number) != 1) number = 0;
    if (number != 4) {
        puts("That is not your locker.");
    } else {
        printf("Code: ");
        if (!fgets(line, sizeof line, stdin)) line[0] = '\0';
        line[strcspn(line, "\r\n")] = '\0';
        std::string code(line);
        try {
            for (Locker *l : wall) {
                if (l->number() != number) continue;
                if (l->open(code)) {
                    printf("Locker %d open. Enjoy your parcel.\n", number);
                    result = 0;
                } else {
                    puts("Wrong code.");
                }
            }
        } catch (const TemperatureAlarm &a) {
            printf("Temperature alarm on locker %d: the door stays shut.\n", a.locker);
            result = 3;
        }
    }
    for (Locker *l : wall) delete l;
    return result;
}
