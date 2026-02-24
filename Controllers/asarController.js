const mongoose = require("mongoose");
const Asar = require("../models/asarModel");
const Users = require("../models/userModel");
const Comm = require("../models/commModel");
const Draft_Asar = require("../models/draftAsarModel");

const getAsar = async (req, res) => {
  const asar = await Asar.find({}).sort({ createdAt: -1 });
  res.status(200).json(asar);
};

const getAsarQuick = async (req, res) => {
  try {
    const asar = await Asar.find({}, "project_info project_natiga").sort({
      createdAt: -1,
    });
    res.status(200).json(asar);
  } catch (error) {
    res
      .status(500)
      .json({ message: "Error fetching Asar data", error: error.message });
  }
};

const getOneAsar = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(404).json({ error: "لا يوجد قياس أثر" });
  }

  const asar = await Asar.findById(id).populate("draft");

  if (!asar) {
    return res.status(404).json({ error: "قياس الأثر غير موجودة" });
  }

  res.status(200).json(asar);
};

const getOneAsarQuick = async (req, res) => {
    const { id } = req.params;
  
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ error: "لا يوجد قياس أثر" });
    }
  
    try {
      const asar = await Asar.findById(id)
        .select("project_info project_natiga")
        .populate("draft", "project_info project_natiga");
  
      if (!asar) {
        return res.status(404).json({ error: "قياس الأثر غير موجود" });
      }
  
      res.status(200).json(asar);
    } catch (error) {
      res.status(500).json({ error: "حدث خطأ أثناء استرجاع قياس الأثر", details: error.message });
    }
  };

const addUserToToggableUsers = async (req, res) => {
  const { id } = req.params;
  const { userId } = req.body;

  try {
    const asar = await Asar.findById(id);
    const user = await Users.findById(userId);
    console.log(user);

    if (!asar) {
      return res.status(404).json({ message: "Asar not found" });
    }
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (
      asar.toggable_users.includes(userId) ||
      user.toggable_asars.includes(id)
    ) {
      return res
        .status(400)
        .json({ message: "User already exists in the toggable_users array" });
    }

    asar.toggable_users.push(userId);
    user.toggable_asars.push(id);
    await asar.save();
    await user.save();

    res
      .status(200)
      .json({ message: "User added to toggable_users array", asar });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const removeUserFromToggableUsers = async (req, res) => {
  const { id } = req.params;
  const { userId } = req.body;

  try {
    const asar = await Asar.findById(id);
    const user = await Users.findById(userId);

    if (!asar) {
      return res.status(404).json({ message: "Asar not found" });
    }
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const userIndex = asar.toggable_users.indexOf(userId);
    const asarIndex = user.toggable_asars.indexOf(id);
    if (userIndex === -1) {
      return res
        .status(400)
        .json({ message: "User not found in the toggable_users array" });
    }
    if (asarIndex === -1) {
      return res
        .status(400)
        .json({ message: "Asar not found in the toggable_asars array" });
    }

    asar.toggable_users.splice(userIndex, 1);
    user.toggable_asars.splice(asarIndex, 1);
    await asar.save();
    await user.save();

    res
      .status(200)
      .json({ message: "User removed from toggable_users array", asar });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const createAsar = async (req, res) => {
  const { id } = req.params;
  console.log(req.body);
  try {
    const {
      project_info,
      project_goals_1,
      project_goals_2,
      project_tahlils,
      m3neen,
      project_natiga,
      mod5alat,
    } = req.body;

    const draft_asar = await Draft_Asar.create({
      project_info,
      project_goals_1,
      project_goals_2,
      project_tahlils,
      m3neen,
      project_natiga,
      mod5alat,
    });

    let kema_mogtama3ya = 0;

    for (let i = 0; i < project_natiga.length; i++) {
      kema_mogtama3ya += project_natiga[i].total_years;
    }
    let mod5alatNumber;
    const parsedMod5alat = parseInt(mod5alat);
    if (!isNaN(parsedMod5alat)) {
      mod5alatNumber = parsedMod5alat;
    } else {
      mod5alatNumber = 0;
    }

    let safy_kema_mogtama3ya = Math.round(kema_mogtama3ya - mod5alatNumber);
    let aed = kema_mogtama3ya / mod5alatNumber;

    const asar = await Asar.create({
      project_info,
      project_goals_1,
      project_goals_2,
      project_tahlils,
      m3neen,
      project_natiga,
      mod5alat: mod5alatNumber,
      kema_mogtama3ya,
      safy_kema_mogtama3ya,
      aed,
      draft: draft_asar._id,
    });

    const comm = await Comm.findById(id);
    const existingAsarArray = comm.comm_asar;
    existingAsarArray.push(asar._id);
    comm.comm_asar = existingAsarArray;
    await comm.save();

    res.status(200).json(asar);
  } catch (error) {

    console.error(error);
    res.status(500).json({ error: "حدث خطأ أثناء إنشاء قياس الأثر" });
  }
};

const deleteAsar = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(404).json({ error: "لا يوجد قياس أثر" });
  }

  let asar;
  try {
    asar = await Asar.findById(id);
  } catch (error) {
    console.error("Error finding Asar:", error);
    return res.status(500).json({ error: "خطأ في الخادم" });
  }

  if (!asar) {
    return res.status(404).json({ error: "قياس الأثر غير موجود" });
  }

  let comm;
  try {
    comm = await Comm.findOne({ comm_asar: asar._id });
  } catch (error) {
    console.error("Error finding Comm:", error);
    return res.status(500).json({ error: "خطأ في الخادم" });
  }

  if (!comm) {
    return res.status(404).json({ error: "لا يوجد مجتمع مرتبط بقياس الأثر" });
  }


  const indexOfDeletedAsar = comm.comm_asar.indexOf(asar._id);
  if (indexOfDeletedAsar !== -1) {
    comm.comm_asar.splice(indexOfDeletedAsar, 1);
  }

  try {
    await comm.save();

    await Asar.findByIdAndDelete(id);

    res.status(200).json(asar);
  } catch (error) {
    console.error("Error deleting Asar:", error);
    res.status(500).json({ error: "خطأ في الخادم" });
  }
};

const updateAsar = async (req, res) => {
  const { id } = req.params;
  console.log(req.body);

  try {
    const {
      project_info,
      project_goals_1,
      project_goals_2,
      project_tahlils,
      m3neen,
      project_natiga,
      mod5alat,
    } = req.body;

    let kema_mogtama3ya = 0;
    project_natiga.forEach((natiga) => {
      kema_mogtama3ya += natiga.total_years;
    });

    let mod5alatNumber = parseInt(mod5alat, 10);
    if (isNaN(mod5alatNumber)) {
      mod5alatNumber = 0;
    }

    let safy_kema_mogtama3ya = Math.round(kema_mogtama3ya - mod5alatNumber);
    let aed =
      mod5alatNumber !== 0
        ? (kema_mogtama3ya / mod5alatNumber)
        : 0;

    const asar = await Asar.findOneAndUpdate(
      { _id: id },
      {
        project_info,
        project_goals_1,
        project_goals_2,
        project_tahlils,
        m3neen,
        project_natiga,
        mod5alat: mod5alatNumber,
        kema_mogtama3ya,
        safy_kema_mogtama3ya,
        aed,
      },
      { new: true, runValidators: true }
    );

    if (!asar) {
      return res.status(404).json({ error: "Asar not found" });
    }

    res.status(200).json(asar);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ error: "An error occurred while updating the Asar" });
  }
};

module.exports = {
  getAsar,
  getAsarQuick,
  getOneAsar,
  getOneAsarQuick,
  createAsar,
  updateAsar,
  deleteAsar,
  addUserToToggableUsers,
  removeUserFromToggableUsers,
};
