/* Chapter 24, Exercises 24.1 to 24.4: a weather station that calibrates its three sensors.
 * C++ classes with virtual functions, std::string, std::vector and an exception.
 * Find the calibration readings with Ghidra and x64dbg, not here. */
#include <cstdio>
#include <string>
#include <vector>

struct SensorFault {
    int channel;
    const char *why;
};

class Sensor {
public:
    Sensor(const char *name, int offset) : name_(name), offset_(offset) {}
    virtual ~Sensor() {}
    virtual int read(int raw) const = 0;
    virtual const char *unit() const { return "units"; }
    const std::string &name() const { return name_; }

protected:
    std::string name_;
    int offset_;
};

class Thermometer : public Sensor {
public:
    explicit Thermometer(int offset) : Sensor("thermometer", offset) {}
    int read(int raw) const override { return raw * 9 / 5 + 32 + offset_; }
    const char *unit() const override { return "F"; }
};

class Barometer : public Sensor {
public:
    Barometer(int offset, int scale) : Sensor("barometer", offset), scale_(scale) {}
    int read(int raw) const override { return raw * scale_ - offset_; }
    const char *unit() const override { return "hPa"; }

private:
    int scale_;
};

class Hygrometer : public Sensor {
public:
    explicit Hygrometer(int offset) : Sensor("hygrometer", offset) {}
    int read(int raw) const override {
        if (raw < 0 || raw > 100) throw SensorFault{2, "humidity out of range"};
        return 100 - raw + offset_;
    }
};

static const int expected[3] = { 3032, 62, 70 };

int main(void) {
    std::vector<Sensor *> sensors;
    sensors.push_back(new Barometer(7, 3));
    sensors.push_back(new Hygrometer(4));
    sensors.push_back(new Thermometer(-5));

    printf("Calibration readings (three numbers): ");
    int raw[3];
    if (scanf("%d %d %d", &raw[0], &raw[1], &raw[2]) != 3) {
        puts("Expected three numbers.");
        return 2;
    }

    int good = 0;
    try {
        for (size_t i = 0; i < sensors.size(); i++) {
            if (sensors[i]->read(raw[i]) == expected[i]) good++;
        }
    } catch (const SensorFault &f) {
        printf("Sensor fault on channel %d: %s\n", f.channel, f.why);
        return 3;
    }

    int result = 1;
    if (good == 3) {
        printf("Station calibrated:");
        for (size_t i = 0; i < sensors.size(); i++)
            printf(" %s in %s%s", sensors[i]->name().c_str(), sensors[i]->unit(), i + 1 < sensors.size() ? "," : ".\n");
        result = 0;
    } else {
        puts("Calibration failed.");
    }
    for (Sensor *s : sensors) delete s;
    return result;
}
