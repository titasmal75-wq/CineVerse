import User from "../models/User.js";
import generateTokens from "../utils/generateTokens.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";



export const register = async (req , res) =>{

    try{
        const {name , email , password} = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Name, email, and password are required"
            });
        }

        const existUser = await User.findOne({email: email.toLowerCase().trim()});

        if(existUser){
            return res.status(409).json({
                success : false ,
                message : "User already exists"
            })
        }

        const hashPassword = await bcrypt.hash(password, 12);

        const user = await User.create({
            name: name.trim(),
            email: email.toLowerCase().trim(),
            password: hashPassword
        });

        return res.status(201).json({
            success: true,
            message: "Registration successful",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch(err){
        res.status(500).json({
            success: false,
            message: err.message
        });
    }
};

export const login  = async(req , res) =>{

    try{
        const {email , password} = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const user = await User.findOne({email: email.toLowerCase().trim()});

        if(!user){
            return res.status(400).json({
                success: false , 
                message : "User does not exist"
            })
        }

        const isMatch = await bcrypt.compare(password , user.password);

        if(!isMatch){
            return res.status(401).json({
                success : false , 
            message : "Password does not match"
            })
        };

        const {accessToken , refreshToken} = generateTokens(user);

        user.refreshToken = await bcrypt.hash(refreshToken , 12);
        await user.save();

        res.cookie("refreshToken" , refreshToken , {
            httpOnly : true , 
            secure : process.env.NODE_ENV === 'production' , 
            sameSite : process.env.NODE_ENV === "production" ? "none" : "lax",
            path: "/api/auth",
            maxAge : 7 * 24 * 60 * 60 * 1000
        });

        res.status(200).json({
            success : true , 
            message : "Login successful" , 
            accessToken ,
            user :{
                id : user._id , 
                name  : user.name , 
                email : user.email , 
                role : user.role
            }
        });
    } catch(error){
        res.status(500).json({
            message : error.message
        })
    }
};



export const refresh = async (req, res) => {
    try {
        const token = req.cookies.refreshToken;

        if (!token) {
            return res.status(401).json({
                message: "Refresh token missing"
            });
        }

        const decoded = jwt.verify(
            token,
            process.env.REFRESH_TOKEN_SECRET
        );

        const user = await User.findById(decoded.id);

        if (!user || !user.refreshToken) {
            return res.status(403).json({
                message: "Invalid refresh token"
            });
        }

        const isValid = await bcrypt.compare(
            token,
            user.refreshToken
        );

        if (!isValid) {
            return res.status(403).json({
                message: "Invalid refresh token"
            });
        }

        const tokens = generateTokens(user);

        user.refreshToken = await bcrypt.hash(
            tokens.refreshToken,
            12
        );

        await user.save();

        res.cookie("refreshToken", tokens.refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
            maxAge: 7 * 24 * 60 * 60 * 1000,
            path: "/api/auth"
        });

        res.status(200).json({
            success: true,
            accessToken: tokens.accessToken
        });

    } catch (error) {
        res.status(403).json({
            message: "Session expired. Please login again."
        });
    }
};



export const logout = async (req, res) => {
    try {
        const token = req.cookies.refreshToken;

        if (token) {
            try {
                const decoded = jwt.verify(
                    token,
                    process.env.REFRESH_TOKEN_SECRET
                );

                await User.findByIdAndUpdate(decoded.id, {
                    $set: { refreshToken: null }
                });

            } catch {
                // Invalid or expired token
            }
        }

        res.clearCookie("refreshToken", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
            path: "/api/auth"
        });

        res.status(200).json({
            success: true,
            message: "Logout successful"
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};

export const getMe = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select("name email role");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        return res.status(200).json({
            success: true,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};