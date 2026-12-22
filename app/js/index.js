let oldStore;
let oldDepartment;
let department, semester, year;
let deptSelect = document.getElementById('department');
let semSelect = document.getElementById('semester');
let yearSelect = document.getElementById('year');
//window.addEventListener('load', function() {
document.addEventListener('DOMContentLoaded', function() {
    getCurrentStore();
    storage.getSettingKeys().then(function(keys) {
        // An array of all the key names.
        console.log("Local forage keys: " + keys);
        // storage.getSetting('currentStore').then(function(currStore) {
        //     console.log("Current Store: " + currStore);
    })

    const promise = indexedDB.databases();
    promise.then((databases) => {
        console.log("IndexedDB Databases: ")
            //console.log each database
        databases.forEach((database) => {
                console.log(database.name);
            })
            //console.log(databases);
    });

});

function getCurrentStore() {
    storage.getSetting('currentStore').then(function(savedStore, err) {

        console.log("Current database: " + savedStore);
        if (err) {
            console.log('Error: ' + err);
        }
        ///if storeName exists
        if (savedStore) {
            console.log("Saved Store Name exists: " + savedStore);
            currentStore = openSemesterStore(savedStore);
            storage.activate(currentStore);
            currentStore.keys().then(function(keys) {
                // An array of all the key names.
                console.log("saved store keys: " + keys);
            });
            ///storeName = savedStore;

            //set the dropdowns
            department = savedStore.split(" ")[0];
            semester = savedStore.split(" ")[1];
            year = savedStore.split(" ")[2];

            deptSelect.value = department;
            semSelect.value = semester;
            yearSelect.value = year;

            oldDepartment = department;
            oldStore = savedStore;
            console.log(oldStore);
            document.getElementById('currentSemester').textContent = "Current semester: " + savedStore;


        } else {
            document.getElementById('currentSemester').textContent = "No current semester. Set a department, semester and year below."
        }
    })

};

async function storeData() {
    var newStore = deptSelect.value + ' ' + semSelect.value + ' ' + yearSelect.value;
    console.log(newStore, oldStore);
    console.log(oldDepartment, deptSelect.value);

    if (deptSelect.value === "" || semSelect.value === "" || yearSelect.value === "") {
        showToast("Set a department, semester and year in the dropdown menus.")
        return;
    }

    if (newStore === oldStore) {
        console.log("Old store is the same as the new store: Going to other page");
        window.location.href = "./app/html/weekGrid.html";
    }

    if (newStore !== oldStore) {
        await setNewStore(newStore, oldStore);
    } else if (!oldStore) {
        await setNewStore(newStore, oldStore);
    }
};

async function setNewStore(newStore, oldStoreName) {
    // let oldStoreName = await storage.getSetting('currentStore');
    console.log(oldStoreName);
    if (!oldStoreName) {
        console.log("Old store name does not exist");
        await storage.setSetting('currentStore', newStore);
        if (storage.isCloudMode()) {
            try {
                await storage.createSemester(newStore);
            } catch (e) {
                console.log("Could not seed new semester from department lists:", e);
            }
        }
        console.log("New store created: " + newStore);
        storage.getSetting('currentStore').then(function(savedStore, err) {
            console.log("value: " + savedStore);
        });
        window.location.href = "./app/html/faculty.html";
        return;
    }

    let newDepartment = deptSelect.value;
    let userConfirmation;
    let oldStoreInstance, currentStore;
    if (newDepartment !== oldDepartment) {
        userConfirmation = confirm("The department is going to be changed. Would you like to proceed? (Old data will still be available to you.)");
    } else {
        userConfirmation = confirm("Would you like to go to a new semester? (Old data will still be available to you.)");
    }
    if (userConfirmation) {
        console.log("confirmed")
        //Make the new semester the active store before anything else: every page resolves its
        //store from this saved key, so if it were still on the previous department the user
        //would see that department's data.
        await storage.setSetting('currentStore', newStore);
        if (storage.isCloudMode()) {
            //Cloud mode: seed the new term from the TARGET department's saved catalogs
            //(<DEPT>/courses and <DEPT>/faculty), whatever the previous store/department was.
            try {
                await storage.createSemester(newStore);
            } catch (e) {
                console.log("Could not seed new semester from department lists:", e);
            }
        }
        currentStore = openSemesterStore(newStore);
        storage.activate(currentStore);

        let keys = await currentStore.keys();
        console.log("New store keys: " + keys);

        //Local mode only: seed a brand-new semester in the SAME department by copying that
        //division's faculty and course lists forward. When the department changes, the new store
        //is left untouched so EHS data can never leak into (or be copied from) BUS and vice versa.
        //Each list is copied independently only when that key is absent, so a store that already
        //has one list keeps it ("if they are not already present").
        if (!storage.isCloudMode() && oldDepartment === newDepartment) {
            console.log("Same department: copying 'faculty' and 'courses' from old store if they don't exist in the new store");
            oldStoreInstance = openSemesterStore(oldStoreName);

            if (!keys.includes('faculty')) {
                let facultyData;
                if (oldStoreInstance) { // Check if oldStoreInstance is defined
                    facultyData = await oldStoreInstance.getItem('faculty');
                    if (facultyData) {
                        //New term starts everyone available and unscheduled.
                        facultyData = facultyData.map(function(f) {
                            return Object.assign({}, f, { currentCourses: [], available: true, notes: "" });
                        });
                    } else {
                        console.log("No 'faculty' data found in old store");
                        facultyData = [];
                    }
                } else {
                    console.log("Old store does not exist");
                    facultyData = []; // Default value if old store does not exist
                }
                await currentStore.setItem('faculty', facultyData);
            }

            if (!keys.includes('courses')) {
                let coursesData;
                if (oldStoreInstance) { // Check if oldStoreInstance is defined
                    coursesData = await oldStoreInstance.getItem('courses');
                    if (coursesData) {
                        coursesData = coursesData.map(function(c) { return Object.assign({}, c, { sections: 0 }); });
                    } else {
                        console.log("No 'courses' data found in old store");
                        coursesData = [];
                    }
                } else {
                    console.log("Old store does not exist");
                    coursesData = []; // Default value if old store does not exist
                }
                await currentStore.setItem('courses', coursesData);
            }
        } else if (!storage.isCloudMode()) {
            console.log("Department changed: new semester starts empty — nothing is copied between departments.");
        }
        oldStore = newStore;
        oldDepartment = newDepartment;
        window.location.href = "./app/html/faculty.html";

    } else {
        console.log("not confirmed")
        return;
    }
};

function returnKeyData() {
    var keyName = document.getElementById("key").value;
    var data = document.getElementById("data").value;
    document.getElementById("result").innerHTML = "Key: " + keyName + ", Data: " + data;
    setData(keyName, data);
};